'use client';

import { useId, useState } from 'react';

import { AdminButton } from '@/components/admin/AdminPrimitives';
import { Icon } from '@/components/ui/Icon';

import { PlaceText } from '../components/CurrentBooking';
import { MODE_LABELS } from '../domain/labels';
import { MESSAGE_MAX, overlaps, PLACE_MAX } from '../domain/rules';
import type { OwnerDecisionInput } from '../schemas';
import { dayKey, dayLabel, durationLabel, minutesBetween, rangeLabel } from '../domain/time';
import { BOOKING_MODES, type AdminBooking, type BookingMode, type TimeRange } from '../types';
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

/** The link or address given last for each way of meeting, to offer again. */
export function recentPlaces(
	bookings: readonly AdminBooking[],
): Partial<Record<BookingMode, string>> {
	const places: Partial<Record<BookingMode, string>> = {};
	for (const booking of [...bookings].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
		if (booking.place) places[booking.mode] ??= booking.place;
	}
	return places;
}

function TimeText({ startAt, endAt }: TimeRange) {
	return (
		<span className={styles.when}>
			<b>{rangeLabel(startAt, endAt)}</b>
			{dayLabel(dayKey(startAt))} · {durationLabel(minutesBetween(startAt, endAt))}
		</span>
	);
}

type Panel = 'main' | 'decline' | 'cancel';

export default function BookingDetail({
	booking,
	waiting,
	recentPlaces: recent,
	now,
	busy,
	problem,
	onDecide,
}: {
	booking: AdminBooking;
	waiting: AdminBooking[];
	recentPlaces: Partial<Record<BookingMode, string>>;
	now: number;
	busy: boolean;
	problem: string | null;
	onDecide: (decision: OwnerDecisionInput, others: number) => void;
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

	const closed = !pending && !agreed;
	const offer = (mode === 'IN_PERSON' && booking.suggestedPlace) || recent[mode];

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
					placeholder="Có thể điền sau"
					onChange={(event) => setPlaces({ ...places, [mode]: event.target.value })}
				/>
				{offer && !place ? (
					<button
						type="button"
						className={styles.suggest}
						onClick={() => setPlaces({ ...places, [mode]: offer })}
					>
						<Icon name="add" size={16} />
						<span>{offer}</span>
					</button>
				) : null}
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
				placeholder="Không bắt buộc"
				onChange={(event) => setMessage(event.target.value)}
			/>
		</div>
	);

	return (
		<div className={styles.detail}>
			<p>
				<StateBadge booking={booking} />
			</p>
			<dl>
				<dt>{booking.proposed ? 'Giờ đang giữ' : 'Thời gian'}</dt>
				<dd>
					<TimeText {...booking} />
				</dd>
				{booking.proposed ? (
					<>
						<dt>Khách xin đổi sang</dt>
						<dd>
							<TimeText {...booking.proposed} />
						</dd>
					</>
				) : null}
				{closed || booking.suggestedPlace ? (
					<>
						<dt>Khách muốn</dt>
						<dd>
							{MODE_LABELS[booking.mode]}
							{booking.suggestedPlace ? ` · ${booking.suggestedPlace}` : ''}
						</dd>
					</>
				) : null}
				{booking.place ? (
					<>
						<dt>{booking.mode === 'ONLINE' ? 'Link họp' : 'Địa điểm'}</dt>
						<dd>
							<PlaceText place={booking.place} />
						</dd>
					</>
				) : null}
				{booking.note ? (
					<>
						<dt>Lời nhắn</dt>
						<dd className={styles.note}>{booking.note}</dd>
					</>
				) : null}
				{booking.closeMessage ? (
					<>
						<dt>Bạn đã nhắn</dt>
						<dd className={styles.note}>{booking.closeMessage}</dd>
					</>
				) : null}
			</dl>

			{problem ? (
				<p className={styles.problem} role="alert">
					{problem}
				</p>
			) : null}

			{panel === 'main' && pending ? (
				<div className={styles.form}>
					{meeting}
					{others ? <p className={styles.warning}>{others} yêu cầu khác trùng giờ này.</p> : null}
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
					{others ? <p className={styles.warning}>{others} yêu cầu khác trùng giờ mới.</p> : null}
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
