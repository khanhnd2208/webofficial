import { AdminBadge } from '@/components/admin/AdminPrimitives';

import { MODE_LABELS } from '../domain/labels';
import { dayKey, dayLabel, rangeLabel } from '../domain/time';
import type { AdminBooking } from '../types';
import styles from './studio.module.css';

export function StateBadge({ booking }: { booking: AdminBooking }) {
	if (booking.proposed) return <AdminBadge tone="warning">Xin đổi giờ</AdminBadge>;
	switch (booking.state) {
		case 'PENDING':
			return <AdminBadge tone="warning">Chờ duyệt</AdminBadge>;
		case 'CONFIRMED':
			return <AdminBadge tone="accent">Đã duyệt</AdminBadge>;
		case 'DONE':
			return <AdminBadge>Đã qua</AdminBadge>;
		case 'EXPIRED':
			return <AdminBadge>Quá giờ, chưa trả lời</AdminBadge>;
		case 'DECLINED':
			return (
				<AdminBadge>
					{booking.closedBy === 'SYSTEM' ? 'Trùng giờ người khác' : 'Đã từ chối'}
				</AdminBadge>
			);
		case 'CANCELLED':
			return <AdminBadge>{booking.closedBy === 'GUEST' ? 'Khách hủy' : 'Bạn hủy'}</AdminBadge>;
	}
}

export default function BookingList({
	bookings,
	grouped,
	empty,
	onOpen,
}: {
	bookings: AdminBooking[];
	/** The list holds one state, named above it, so only the exceptions carry a badge. */
	grouped: boolean;
	empty: string;
	onOpen: (booking: AdminBooking) => void;
}) {
	if (!bookings.length) return <p className={styles.empty}>{empty}</p>;
	return (
		<ul className={styles.list}>
			{bookings.map((booking) => {
				const time = booking.proposed ?? booking;
				return (
					<li key={booking.id}>
						<button type="button" onClick={() => onOpen(booking)}>
							<b>{booking.displayName ?? booking.email}</b>
							<span>
								{dayLabel(dayKey(time.startAt))}, {rangeLabel(time.startAt, time.endAt)}
							</span>
							<span className={styles.tags}>
								{!grouped || booking.proposed ? <StateBadge booking={booking} /> : null}
								<AdminBadge>{MODE_LABELS[booking.mode]}</AdminBadge>
								{booking.state === 'CONFIRMED' && !booking.place ? (
									<AdminBadge tone="warning">
										{booking.mode === 'ONLINE' ? 'Chưa có link' : 'Chưa có địa điểm'}
									</AdminBadge>
								) : null}
							</span>
						</button>
					</li>
				);
			})}
		</ul>
	);
}
