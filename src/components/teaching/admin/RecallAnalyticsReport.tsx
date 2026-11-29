'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import {
	AnalyticsInsights,
	AnalyticsKpiGrid,
	AnalyticsTabs,
	analyticsStyles,
	formatDecimal,
	formatDuration,
	formatNumber,
	formatPercent,
} from '@/components/admin/analytics';
import { AdminEmptyState, AdminPageHeader } from '@/components/admin/AdminPageHeader';
import adminStyles from '@/components/admin/AdminStudio.module.css';
import { routes } from '@/config/routes';
import type { RecallReport } from '@/features/active-recall/analytics/contracts';
import { buildRecallInsights } from '@/features/active-recall/analytics/insights';
import { RecallAnalyticsTabsContent, type RecallTabId } from './RecallAnalyticsTabs';
import { RecallFilterBar } from './RecallFilterBar';
import { RecallVisitorDrawer } from './RecallVisitorDrawer';
import { recallReportHref } from './recallReportLinks';

export { recallReportHref } from './recallReportLinks';

const VALID_TABS: readonly RecallTabId[] = ['overview', 'classes', 'decks', 'arena', 'visitors'];

export function RecallAnalyticsReport({
	report,
	initialTab,
}: {
	report: RecallReport;
	initialTab?: string;
}) {
	const resolvedInitialTab: RecallTabId =
		initialTab && (VALID_TABS as readonly string[]).includes(initialTab)
			? (initialTab as RecallTabId)
			: report.filters.visitor
				? 'visitors'
				: 'overview';

	const [tab, setTab] = useState<RecallTabId>(resolvedInitialTab);
	const [deckFilter, setDeckFilter] = useState<'all' | 'active' | 'unused'>('all');

	const { totals, previousTotals, filters, arena } = report;

	const insights = useMemo(() => {
		return buildRecallInsights(report).map((item) => {
			if (item.id === 'low-class-coverage') {
				return {
					...item,
					action: { label: 'Xem bảng theo lớp', onClick: () => setTab('classes') },
				};
			}
			if (item.id === 'unused-decks') {
				return {
					...item,
					action: {
						label: 'Lọc bộ thẻ 0 lượt',
						onClick: () => {
							setDeckFilter('unused');
							setTab('decks');
						},
					},
				};
			}
			if (item.id === 'arena-hard-card') {
				return {
					...item,
					action: { label: 'Xem tab Arena', onClick: () => setTab('arena') },
				};
			}
			if (item.id === 'high-bounce') {
				return {
					...item,
					action: { label: 'Xem danh sách khách', onClick: () => setTab('visitors') },
				};
			}
			return item;
		});
	}, [report]);

	const hasAnyData = totals.visitors > 0 || arena.totalTurns > 0;

	return (
		<div className={`${adminStyles.page} ${adminStyles.wide}`}>
			<AdminPageHeader
				eyebrow="Thống kê giảng dạy"
				title="Thống kê Active Recall"
				description="Theo dõi mức độ ôn tập ẩn danh theo lớp và bộ thẻ, đối chiếu trực tiếp với kết quả Kiểm tra bài cũ (Arena)."
				actions={
					<>
						<Link
							href={routes.mySpaceTeaching}
							className={`${adminStyles.button} ${adminStyles.quiet}`}
						>
							← Quản lý giảng dạy
						</Link>
						<Link
							href={routes.admin.learnAnalytics}
							className={`${adminStyles.button} ${adminStyles.secondary}`}
						>
							Chuyển sang Thống kê khóa học →
						</Link>
					</>
				}
			/>

			<RecallFilterBar report={report} activeTab={tab} />

			{!hasAnyData ? (
				<div className="mt-6" role="status">
					<AdminEmptyState
						icon="recallAnalytics"
						title="Chưa có lượt sử dụng trong khoảng ngày và bộ lọc đã chọn"
						description="Dữ liệu bắt đầu được ghi nhận từ khi tính năng được triển khai. Thử mở rộng sang 90 ngày hoặc xóa bộ lọc đang chọn."
					/>
					<div className={`${adminStyles.chips} mt-4 justify-center`}>
						{[90, 365].map((days) => {
							const end = report.today;
							const start = new Date(Date.parse(end) - (days - 1) * 86_400_000)
								.toISOString()
								.slice(0, 10);
							return (
								<Link
									key={days}
									className={adminStyles.chip}
									href={recallReportHref(filters, {
										start,
										end,
										visitor: '',
										page: 1,
										historyPage: 1,
									})}
								>
									Xem {days} ngày
								</Link>
							);
						})}
					</div>
				</div>
			) : (
				<div className={`${analyticsStyles.stack} mt-5`}>
					<AnalyticsKpiGrid
						columns={5}
						items={[
							{
								id: 'learners',
								label: 'Khách đã học',
								value: formatNumber(totals.learners),
								note: `${formatPercent(totals.learners, totals.visitors)} / ${formatNumber(totals.visitors)} khách mở (${formatNumber(totals.opens)} lượt mở)`,
								current: totals.learners,
								previous: previousTotals.learners,
							},
							{
								id: 'sessions',
								label: 'Phiên đã học',
								value: formatNumber(totals.sessions),
								note: `TB ${formatDecimal(totals.sessionsPerLearner, 1)} phiên / khách đã học`,
								current: totals.sessions,
								previous: previousTotals.sessions,
							},
							{
								id: 'seconds',
								label: 'Thời lượng ôn',
								value: formatDuration(totals.seconds),
								note: totals.learners
									? `TB ${formatDuration(totals.avgSecondsPerLearner)} / khách · ${formatDuration(totals.avgSecondsPerSession)} / phiên`
									: 'Chưa có thời lượng',
								current: totals.seconds,
								previous: previousTotals.seconds,
							},
							{
								id: 'reveals',
								label: 'Lượt mở đáp án',
								value: formatNumber(totals.reveals),
								note: totals.sessions
									? `TB ${formatDecimal(totals.avgRevealsPerSession, 1)} đáp án / phiên`
									: 'Chưa có lượt lật đáp án',
								current: totals.reveals,
								previous: previousTotals.reveals,
							},
							{
								id: 'habit',
								label: 'Ôn lặp lại (≥ 2 ngày)',
								value: formatNumber(totals.multiDayLearners),
								note: `${formatNumber(totals.returning)} khách quay lại từ kỳ trước`,
							},
						]}
					/>

					<AnalyticsInsights items={insights} />

					<AnalyticsTabs
						activeId={tab}
						onSelect={(next) => setTab(next as RecallTabId)}
						tabs={[
							{ id: 'overview', label: 'Tổng quan & Xu hướng' },
							{ id: 'classes', label: 'Lớp & Môn học', count: report.classes.length },
							{ id: 'decks', label: 'Bộ thẻ', count: report.decks.length },
							{ id: 'arena', label: 'Kiểm tra bài cũ (Arena)', count: arena.totalTurns },
							{ id: 'visitors', label: 'Khách ẩn danh', count: report.visitorCount },
						]}
					/>

					<RecallAnalyticsTabsContent
						report={report}
						tab={tab}
						deckFilter={deckFilter}
						onDeckFilterChange={setDeckFilter}
					/>
				</div>
			)}

			<RecallVisitorDrawer report={report} activeTab={tab} />
		</div>
	);
}
