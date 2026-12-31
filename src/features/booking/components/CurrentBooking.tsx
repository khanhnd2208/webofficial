'use client';

import { useState, type ReactNode, type Ref } from 'react';

import { Icon } from '@/components/ui/Icon';

import { calendarHref, placeHref } from '../domain/choice';
import { MODE_LABELS, whenLabel } from '../domain/labels';
import { dayKey, dayLabel, durationLabel, minutesBetween, rangeLabel } from '../domain/time';
import type { GuestBooking } from '../types';
import styles from './booking.module.css';
import Lines from './Lines';

export function PlaceText({ place }: { place: string }) {
	const href = placeHref(place);
	if (!href) return place;
	return (
		<a href={href} target="_blank" rel="noopener noreferrer" className={styles.placeLink}>
			{place}
		</a>
	);
}

/** The request or appointment still ahead: how it stands, and the way to move or cancel it. */
export default function CurrentBooking({
	booking,
	email,
	now,
	justSent,
	busy,
	problem,
	headingRef,
	onMove,
	onKeep,
	onCancel,
}: {
	booking: GuestBooking;
	email: string;
	now: number;
	justSent: boolean;
	busy: boolean;
	problem: string | null;
	headingRef: Ref<HTMLHeadingElement>;
	/** Absent while no new time can be chosen. */
	onMove?: () => void;
	onKeep: () => void;
	onCancel: () => void;
}) {
	const [asking, setAsking] = useState(false);
	const waiting = booking.state === 'PENDING';
	const started = new Date(booking.startAt).getTime() <= now;

	const rows: [string, ReactNode][] = [
		['Ngày', dayLabel(dayKey(booking.startAt), { year: true })],
		['Giờ Việt Nam', rangeLabel(booking.startAt, booking.endAt)],
		['Thời lượng', durationLabel(minutesBetween(booking.startAt, booking.endAt))],
		['Cách gặp', MODE_LABELS[booking.mode]],
	];
	if (booking.place) {
		rows.push([
			booking.mode === 'ONLINE' ? 'Link họp' : 'Địa điểm',
			<PlaceText key="place" place={booking.place} />,
		]);
	} else if (booking.suggestedPlace && booking.mode === 'IN_PERSON') {
		rows.push(['Chỗ bạn gợi ý', booking.suggestedPlace]);
	}

	return (
		<div className={styles.current}>
			<p className={waiting ? styles.waiting : styles.confirmed}>
				<Icon name={waiting ? 'schedule' : 'check_circle'} size={20} />
				{waiting ? 'Đang chờ tôi xác nhận' : 'Đã xác nhận'}
			</p>
			<h2 ref={headingRef} tabIndex={-1} className={styles.heading}>
				{!waiting ? 'Hẹn gặp bạn!' : justSent ? 'Đã gửi yêu cầu' : 'Yêu cầu của bạn'}
			</h2>
			<Lines rows={rows} />
			{booking.proposed ? (
				<div className={styles.proposal}>
					<p>
						Bạn xin đổi sang <b>{whenLabel(booking.proposed)}</b>. Giờ cũ vẫn được giữ cho tới khi
						tôi xác nhận.
					</p>
					<button type="button" className={styles.quietLink} onClick={onKeep} disabled={busy}>
						Thôi, giữ giờ cũ
					</button>
				</div>
			) : null}
			<p className={styles.words}>
				{waiting
					? 'Giờ này chưa được giữ riêng cho bạn cho tới khi tôi xác nhận. Tôi sẽ trả lời qua email '
					: booking.place
						? 'Mọi thay đổi được báo qua email '
						: booking.mode === 'ONLINE'
							? 'Tôi sẽ gửi link họp trước giờ hẹn, qua email '
							: 'Tôi sẽ báo địa điểm trước giờ hẹn, qua email '}
				<span className={styles.email}>{email}</span>.
			</p>
			{booking.state === 'CONFIRMED' ? (
				<a
					href={calendarHref(booking.startAt, booking.endAt, booking.place)}
					target="_blank"
					rel="noopener noreferrer"
					className="book-link"
				>
					Thêm vào Google Calendar
				</a>
			) : null}
			{problem ? (
				<p role="alert" className="book-notice">
					{problem}
				</p>
			) : null}
			{started ? (
				<p className={styles.words}>Buổi hẹn đã bắt đầu nên không đổi hoặc hủy được nữa.</p>
			) : asking ? (
				<div className={styles.ask} role="group" aria-label="Xác nhận hủy">
					<p>
						<b>{waiting ? 'Hủy yêu cầu này?' : 'Hủy lịch hẹn này?'}</b> Giờ này sẽ dành cho người
						khác.
					</p>
					<div className={styles.actions}>
						<button type="button" className="book-button" onClick={onCancel} disabled={busy}>
							{busy ? 'Đang hủy…' : 'Hủy lịch'}
						</button>
						<button
							type="button"
							className="book-button book-button--plain"
							onClick={() => setAsking(false)}
							disabled={busy}
							autoFocus
						>
							Giữ lại
						</button>
					</div>
				</div>
			) : (
				<div className={styles.actions}>
					{onMove ? (
						<button type="button" className="book-button" onClick={onMove} disabled={busy}>
							Đổi giờ
						</button>
					) : null}
					<button
						type="button"
						className="book-button book-button--plain"
						onClick={() => setAsking(true)}
						disabled={busy}
					>
						{waiting ? 'Hủy yêu cầu' : 'Hủy lịch hẹn'}
					</button>
				</div>
			)}
		</div>
	);
}
