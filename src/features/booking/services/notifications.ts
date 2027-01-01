import 'server-only';

import { prisma } from '@/lib/prisma';
import { routes } from '@/config/routes';
import { whenLabel } from '../domain/labels';
import type { BookingMailEvent, TimeRange } from '../types';

const labels: Record<BookingMailEvent, string> = {
	REQUESTED: 'Đã gửi yêu cầu đặt lịch',
	REQUEST_MOVED: 'Đã đổi giờ chờ duyệt',
	CHANGE_WITHDRAWN: 'Khách đã rút yêu cầu đổi giờ',
	CHANGE_REQUESTED: 'Khách xin đổi giờ',
	APPROVED: 'Lịch hẹn đã được duyệt',
	DECLINED: 'Yêu cầu không được duyệt',
	TAKEN: 'Giờ này đã có người đặt',
	MOVED: 'Đã xác nhận giờ mới',
	CHANGE_DECLINED: 'Giữ nguyên giờ hẹn cũ',
	CANCELLED_BY_GUEST: 'Khách đã hủy lịch',
	CANCELLED_BY_OWNER: 'Khánh đã hủy lịch',
	PLACE: 'Đã cập nhật thông tin gặp mặt',
};

export async function notifications(userId: string, admin: boolean) {
	const rows = await prisma.bookingMail.findMany({
		where: {
			OR: [
				{ recipient: 'GUEST', appointment: { userId } },
				...(admin
					? [{ recipient: 'OWNER', appointment: { schedule: { ownerUserId: userId } } }]
					: []),
			],
		},
		orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
		take: 20,
		select: { id: true, event: true, recipient: true, payload: true },
	});
	return rows.map((row) => {
		const owner = row.recipient === 'OWNER';
		const time = row.payload as unknown as TimeRange & { proposed?: TimeRange };
		return {
			id: row.id,
			title:
				owner && row.event === 'REQUESTED'
					? 'Có yêu cầu đặt lịch mới'
					: labels[row.event as BookingMailEvent],
			when: whenLabel(row.event === 'CHANGE_REQUESTED' && time.proposed ? time.proposed : time),
			href: owner ? routes.admin.booking : routes.myBooking,
		};
	});
}
