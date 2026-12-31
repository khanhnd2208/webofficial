import type { Metadata } from 'next';

import styles from '@/components/admin/AdminStudio.module.css';
import { getOverview } from '@/features/booking/services/overviewService';
import BookingStudio from '@/features/booking/studio/BookingStudio';
import { auth } from '@/lib/auth';

import { requireAdmin } from '../requireAdmin';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Lịch hẹn' };

export default async function AdminBookingPage() {
	const denied = await requireAdmin();
	if (denied) return denied;

	const session = await auth();
	const overview = await getOverview(session!.user.id);
	return (
		<div className={`${styles.page} ${styles.wide}`}>
			<BookingStudio initial={overview} email={session!.user.email ?? ''} />
		</div>
	);
}
