import type { Metadata } from 'next';

import BookSheet from '@/components/site/BookSheet';
import { absoluteUrl } from '@/config/site';
import { routes } from '@/config/routes';
import BookingDesk from '@/features/booking/components/BookingDesk';
import { parseChoice } from '@/features/booking/domain/choice';
import { getBookingStatus } from '@/features/booking/services/guestService';

import { loadDesk } from './loadDesk';

export async function generateMetadata(): Promise<Metadata> {
	const open = await getBookingStatus().then(
		(status) => status.open,
		() => false,
	);
	return {
		title: 'Đặt lịch với tôi',
		description: 'Chọn một giờ trống để trò chuyện cùng Nguyễn Duy Khánh, online hoặc trực tiếp.',
		alternates: { canonical: absoluteUrl(routes.booking) },
		robots: { index: open, follow: true },
	};
}

export default async function BookingPage({
	searchParams,
}: {
	searchParams: Promise<{ gio?: string | string[]; dai?: string | string[] }>;
}) {
	const [{ gio, dai }, desk] = await Promise.all([searchParams, loadDesk()]);
	return (
		<BookSheet testId="booking-page">
			<BookingDesk page="book" {...desk} initialChoice={parseChoice(gio, dai)} />
		</BookSheet>
	);
}
