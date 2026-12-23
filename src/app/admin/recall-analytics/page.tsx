import Link from 'next/link';

import adminStyles from '@/components/admin/AdminStudio.module.css';
import { RecallAnalyticsReport } from '@/components/teaching/admin/RecallAnalyticsReport';
import { routes } from '@/config/routes';
import { getRecallReport } from '@/features/active-recall/analytics/report';
import { recallReportFilters } from '@/features/active-recall/analytics/time';
import { AppError } from '@/lib/appError';

import { requireAdmin } from '../requireAdmin';

export const dynamic = 'force-dynamic';

export default async function AdminRecallAnalyticsPage({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	const denied = await requireAdmin();
	if (denied) return denied;

	const params = await searchParams;
	let report;
	let message = '';
	try {
		const query = Object.fromEntries(
			Object.entries(params).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
		);
		report = await getRecallReport(recallReportFilters(query));
	} catch (error) {
		if (!(error instanceof AppError) || error.status !== 400) throw error;
		message = error.message;
	}

	if (!report) {
		return (
			<div className={`${adminStyles.page} ${adminStyles.wide}`}>
				<div role="alert" className={adminStyles.alert}>
					<p className="font-semibold">{message}</p>
					<Link
						className={`${adminStyles.button} ${adminStyles.secondary}`}
						href={routes.admin.recallAnalytics}
					>
						Xem 30 ngày gần nhất
					</Link>
				</div>
			</div>
		);
	}

	const initialTab = Array.isArray(params.tab) ? params.tab[0] : params.tab;
	return <RecallAnalyticsReport report={report} initialTab={initialTab} />;
}
