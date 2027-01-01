'use client';

import { useState, type Ref } from 'react';

import { Icon } from '@/components/ui/Icon';

import { calendarHref, placeHref } from '../domain/choice';
import { dayKey, dayLabel, daysAwayLabel, rangeLabel } from '../domain/time';
import type { GuestBooking } from '../types';
import styles from './booking.module.css';
import { MODE_ICONS, MODE_NAMES } from './modes';
import When from './When';

export function PlaceText({ place }: { place: string }) {
	const href = placeHref(place);
	if (!href) return place;
	return (
		<a href={href} target="_blank" rel="noopener noreferrer" className={styles.placeLink}>
			{place}
		</a>
	);
}

/** Where a request stands, drawn instead of explained. */
function Progress() {
	return (
		<ol className={styles.progress}>
			<li data-done="">
				<Icon name="check" size={14} />
				Đã gửi
			</li>
			<li aria-current="step">Chờ xác nhận</li>
			<li>Gặp nhau</li>
		</ol>
	);
}

/** The request or appointment still ahead: how it stands, and the way to move or cancel it. */
export default function CurrentBooking({
	booking,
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
	const suggested = booking.mode === 'IN_PERSON' ? booking.suggestedPlace : null;

	return (
		<div className={styles.current}>
			<h2 ref={headingRef} tabIndex={-1} className={styles.heading}>
				{!waiting ? 'Hẹn gặp bạn!' : justSent ? 'Đã gửi yêu cầu' : 'Yêu cầu của bạn'}
			</h2>
			{waiting ? (
				<Progress />
			) : (
				<p className={styles.confirmed}>
					<Icon name="check_circle" size={20} />
					Đã xác nhận · {started ? 'Đang diễn ra' : daysAwayLabel(now, booking.startAt)}
				</p>
			)}

			<div className={styles.ticket}>
				<When startAt={booking.startAt} endAt={booking.endAt} />
				<p className={styles.where}>
					<Icon name={MODE_ICONS[booking.mode]} size={20} />
					<span>
						{booking.place ? (
							<PlaceText place={booking.place} />
						) : (
							<>
								{MODE_NAMES[booking.mode]}
								{suggested ? ` · ${suggested}` : ''}
							</>
						)}
					</span>
				</p>
				{booking.state === 'CONFIRMED' && !started ? (
					<a
						href={calendarHref(booking.startAt, booking.endAt, booking.place)}
						target="_blank"
						rel="noopener noreferrer"
						className={styles.calendarLink}
					>
						<Icon name="calendar_month" size={20} />
						<span>Thêm vào Google Calendar</span>
					</a>
				) : null}
			</div>

			{booking.proposed ? (
				<div className={styles.proposal}>
					<p>
						Chờ đổi sang{' '}
						<b>
							{rangeLabel(booking.proposed.startAt, booking.proposed.endAt)},{' '}
							{dayLabel(dayKey(booking.proposed.startAt))}
						</b>
						. Giờ cũ vẫn được giữ.
					</p>
					<button type="button" className={styles.quietLink} onClick={onKeep} disabled={busy}>
						Thôi, giữ giờ cũ
					</button>
				</div>
			) : null}
			{waiting ? <p className={styles.words}>Giờ này chỉ được giữ khi tôi xác nhận.</p> : null}
			{problem ? (
				<p role="alert" className="book-notice">
					{problem}
				</p>
			) : null}
			{started ? null : asking ? (
				<div className={styles.ask} role="group" aria-label="Xác nhận hủy">
					<b>{waiting ? 'Hủy yêu cầu này?' : 'Hủy lịch hẹn này?'}</b>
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
