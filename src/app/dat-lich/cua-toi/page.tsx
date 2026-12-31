import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import BookSheet from '@/components/site/BookSheet';
import { routes } from '@/config/routes';
import BookingDesk from '@/features/booking/components/BookingDesk';

import { loadDesk } from '../loadDesk';

export const metadata: Metadata = {
	title: 'Lịch hẹn của bạn',
	robots: { index: false, follow: false },
};

export default async function MyBookingPage() {
	const desk = await loadDesk();
	if (!desk.account) redirect(`${routes.login}?from=${encodeURIComponent(routes.myBooking)}`);
	return (
		<BookSheet testId="my-booking-page">
			<BookingDesk page="mine" {...desk} initialChoice={null} />
		</BookSheet>
	);
}
