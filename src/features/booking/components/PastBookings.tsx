import { dayKey, dayLabel, rangeLabel } from '../domain/time';
import type { GuestBooking } from '../types';
import styles from './booking.module.css';

function outcome({ state, closedBy }: GuestBooking): string {
	switch (state) {
		case 'DONE':
			return 'Đã qua';
		case 'EXPIRED':
			return 'Chưa kịp trả lời';
		case 'CANCELLED':
			return closedBy === 'GUEST' ? 'Bạn đã hủy' : 'Tôi phải hủy';
		case 'DECLINED':
			return closedBy === 'SYSTEM' ? 'Giờ đã có người hẹn' : 'Tôi không nhận được';
		default:
			return '';
	}
}

export default function PastBookings({ past }: { past: GuestBooking[] }) {
	if (!past.length) return null;
	return (
		<section className={styles.past} aria-labelledby="past-bookings">
			<h2 id="past-bookings">Trước đây</h2>
			<ul>
				{past.map((booking) => (
					<li key={booking.id}>
						<div>
							<span>
								{dayLabel(dayKey(booking.startAt))}, {rangeLabel(booking.startAt, booking.endAt)}
							</span>
							<span className={styles.leader} aria-hidden="true" />
							<span className={styles.outcome}>{outcome(booking)}</span>
						</div>
						{booking.closeMessage ? <p>{booking.closeMessage}</p> : null}
					</li>
				))}
			</ul>
		</section>
	);
}
