'use client';

import { useId, useState } from 'react';

import { AdminBadge, AdminButton } from '@/components/admin/AdminPrimitives';

import { PlaceText } from '../components/CurrentBooking';
import { MODE_LABELS, whenLabel } from '../domain/labels';
import { MESSAGE_MAX, overlaps, PLACE_MAX } from '../domain/rules';
import type { OwnerDecisionInput } from '../schemas';
import { BOOKING_MODES, type AdminBooking, type TimeRange } from '../types';
import { StateBadge } from './BookingList';
import styles from './studio.module.css';

const spanOf = ({ startAt, endAt }: TimeRange) => ({
	start: Date.parse(startAt),
	end: Date.parse(endAt),
});

/** Who else would lose out: requests and proposed times that overlap the one about to be agreed. */
export function rivals(booking: AdminBooking, waiting: readonly AdminBooking[]): AdminBooking[] {
	const wanted = spanOf(booking.proposed ?? booking);
	return waiting.filter(
		(other) => other.id !== booking.id && overlaps(wanted, spanOf(other.proposed ?? other)),
	);
}

type Panel = 'main' | 'decline' | 'cancel';

export default function BookingDetail({
	booking,
	waiting,
	now,
	busy,
	problem,
	onDecide,
	onRetryMail,
}: {
	booking: AdminBooking;
	waiting: AdminBooking[];
	now: number;
	busy: boolean;
	problem: string | null;
	onDecide: (decision: OwnerDecisionInput, others: number) => void;
	onRetryMail: (id: string) => void;
}) {
	const id = useId();
	const [panel, setPanel] = useState<Panel>('main');
	const [mode, setMode] = useState(booking.mode);
	const [places, setPlaces] = useState({
		ONLINE: '',
		IN_PERSON: '',
		[booking.mode]: booking.place ?? '',
	});
	const place = places[mode];
	const [message, setMessage] = useState('');
	const [removeTime, setRemoveTime] = useState(true);

	const { version } = booking;
	const pending = booking.state === 'PENDING';
	const agreed = booking.state === 'CONFIRMED';
	const started = Date.parse(booking.startAt) <= now;
	const others = pending || booking.proposed ? rivals(booking, waiting).length : 0;
	const approve = () =>
		onDecide({ action: 'approve', version, mode, place: place.trim() || null }, others);

	const meeting = (
		<>
			<div className={styles.field}>
				<label htmlFor={`${id}-mode`}>Cách gặp</label>
				<select
					id={`${id}-mode`}
					value={mode}
					onChange={(event) => setMode(event.target.value as typeof mode)}
				>
					{BOOKING_MODES.map((value) => (
						<option key={value} value={value}>
							{MODE_LABELS[value]}
						</option>
					))}
				</select>
			</div>
			<div className={styles.field}>
				<label htmlFor={`${id}-place`}>{mode === 'ONLINE' ? 'Link họp' : 'Địa điểm'}</label>
				<input
					id={`${id}-place`}
					value={place}
					maxLength={PLACE_MAX * 2}
					autoComplete="off"
					placeholder={mode === 'ONLINE' ? 'https://meet.google.com/…' : 'Địa chỉ hoặc phòng'}
					onChange={(event) => setPlaces({ ...places, [mode]: event.target.value })}
				/>
				<small>Khách nhận được thông tin này qua email. Có thể để trống và điền sau.</small>
			</div>
		</>
	);
	const words = (label: string) => (
		<div className={styles.field}>
			<label htmlFor={`${id}-message`}>{label}</label>
			<textarea
				id={`${id}-message`}
				rows={3}
				value={message}
				maxLength={MESSAGE_MAX}
				onChange={(event) => setMessage(event.target.value)}
			/>
			<small>
				Không bắt buộc. {message.length}/{MESSAGE_MAX} ký tự.
			</small>
		</div>
	);

	return (
		<div className={styles.detail}>
			<p>
				<StateBadge booking={booking} />
			</p>
			<dl>
				<dt>{booking.proposed ? 'Giờ đang giữ' : 'Thời gian'}</dt>
				<dd>{whenLabel(booking)}</dd>
				{booking.proposed ? (
					<>
						<dt>Khách xin đổi sang</dt>
						<dd>{whenLabel(booking.proposed)}</dd>
					</>
				) : null}
				<dt>Khách muốn</dt>
				<dd>
					{MODE_LABELS[booking.mode]}
					{booking.suggestedPlace ? `, gợi ý: ${booking.suggestedPlace}` : ''}
				</dd>
				{booking.place ? (
					<>
						<dt>{booking.mode === 'ONLINE' ? 'Link họp' : 'Địa điểm'}</dt>
						<dd>
							<PlaceText place={booking.place} />
						</dd>
					</>
				) : null}
				<dt>Lời nhắn</dt>
				<dd className={styles.note}>{booking.note ?? 'Không có'}</dd>
				<dt>Email</dt>
				<dd>
					<a href={`mailto:${booking.email}`}>{booking.email}</a>
				</dd>
				{booking.closeMessage ? (
					<>
						<dt>Bạn đã nhắn</dt>
						<dd className={styles.note}>{booking.closeMessage}</dd>
					</>
				) : null}
			</dl>

			{booking.failedMails.map((mail) => (
				<div key={mail.id} className={styles.failed}>
					<AdminBadge tone="danger">Thư lỗi</AdminBadge>
					<span>Thư báo cho {mail.recipient === 'GUEST' ? 'khách' : 'bạn'} chưa gửi được.</span>
					<AdminButton
						size="sm"
						tone="secondary"
						pending={busy}
						onClick={() => onRetryMail(mail.id)}
					>
						Gửi lại
					</AdminButton>
				</div>
			))}
			{problem ? (
				<p className={styles.problem} role="alert">
					{problem}
				</p>
			) : null}

			{panel === 'main' && pending ? (
				<div className={styles.form}>
					{meeting}
					{others ? (
						<p className={styles.warning}>
							{others} yêu cầu khác trùng giờ này. Khi bạn duyệt, họ sẽ được báo chọn giờ khác.
						</p>
					) : null}
					<div className={styles.buttons}>
						<AdminButton icon="check" pending={busy} onClick={approve}>
							Duyệt
						</AdminButton>
						<AdminButton tone="secondary" pending={busy} onClick={() => setPanel('decline')}>
							Từ chối
						</AdminButton>
					</div>
				</div>
			) : null}

			{panel === 'main' && agreed && booking.proposed ? (
				<div className={styles.form}>
					{meeting}
					{others ? (
						<p className={styles.warning}>
							{others} yêu cầu khác trùng giờ mới. Khi bạn đồng ý, họ sẽ được báo chọn giờ khác.
						</p>
					) : null}
					<div className={styles.buttons}>
						<AdminButton icon="check" pending={busy} onClick={approve}>
							Đồng ý đổi giờ
						</AdminButton>
						<AdminButton tone="secondary" pending={busy} onClick={() => setPanel('decline')}>
							Giữ giờ cũ
						</AdminButton>
					</div>
				</div>
			) : null}

			{panel === 'decline' ? (
				<div className={styles.form}>
					{words('Lời nhắn cho khách')}
					<div className={styles.buttons}>
						<AdminButton
							pending={busy}
							onClick={() => onDecide({ action: 'decline', version, message }, 0)}
						>
							{booking.proposed ? 'Giữ giờ cũ và báo khách' : 'Từ chối và báo khách'}
						</AdminButton>
						<AdminButton tone="quiet" pending={busy} onClick={() => setPanel('main')}>
							Quay lại
						</AdminButton>
					</div>
				</div>
			) : null}

			{panel === 'main' && agreed && !booking.proposed ? (
				<div className={styles.form}>
					{meeting}
					<div className={styles.buttons}>
						<AdminButton
							pending={busy}
							disabled={mode === booking.mode && place.trim() === (booking.place ?? '')}
							onClick={() =>
								onDecide({ action: 'place', version, mode, place: place.trim() || null }, 0)
							}
						>
							Lưu và báo khách
						</AdminButton>
						{started ? null : (
							<AdminButton tone="secondary" pending={busy} onClick={() => setPanel('cancel')}>
								Hủy lịch hẹn
							</AdminButton>
						)}
					</div>
				</div>
			) : null}

			{panel === 'cancel' ? (
				<div className={styles.form}>
					{words('Lời nhắn cho khách')}
					<label className={styles.check}>
						<input
							type="checkbox"
							checked={removeTime}
							onChange={(event) => setRemoveTime(event.target.checked)}
						/>
						Bỏ luôn giờ này khỏi giờ trống
					</label>
					<div className={styles.buttons}>
						<AdminButton
							tone="danger"
							pending={busy}
							onClick={() => onDecide({ action: 'cancel', version, message, removeTime }, 0)}
						>
							Hủy và báo khách
						</AdminButton>
						<AdminButton tone="quiet" pending={busy} onClick={() => setPanel('main')}>
							Quay lại
						</AdminButton>
					</div>
				</div>
			) : null}
		</div>
	);
}
