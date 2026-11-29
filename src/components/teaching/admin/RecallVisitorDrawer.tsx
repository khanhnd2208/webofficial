'use client';

import Link from 'next/link';

import {
	AnalyticsDetailDrawer,
	formatDateTimeVi,
	formatDuration,
	formatNumber,
} from '@/components/admin/analytics';
import { AdminBadge } from '@/components/admin/AdminPrimitives';
import adminStyles from '@/components/admin/AdminStudio.module.css';
import {
	RECALL_REPORT_PAGE_SIZE,
	type RecallReport,
} from '@/features/active-recall/analytics/contracts';
import { recallReportHref, visitorLabel } from './recallReportLinks';

export function RecallVisitorDrawer({
	report,
	activeTab,
}: {
	report: RecallReport;
	activeTab: string;
}) {
	const { filters, selectedVisitor } = report;
	if (!filters.visitor) return null;

	const closeHref = recallReportHref(filters, {
		visitor: '',
		historyPage: 1,
		tab: activeTab,
	});
	const historyPages = Math.max(1, Math.ceil(report.historyCount / RECALL_REPORT_PAGE_SIZE));

	return (
		<AnalyticsDetailDrawer
			open
			headingId="recall-history"
			title={`Lịch sử ${visitorLabel(filters.visitor)}`}
			subtitle={
				selectedVisitor
					? `Lần đầu: ${formatDateTimeVi(selectedVisitor.firstSeenAt)} · Lần cuối: ${formatDateTimeVi(selectedVisitor.lastSeenAt)}`
					: 'Mã trình duyệt ẩn danh'
			}
			closeHref={closeHref}
			closeLabel="Đóng lịch sử"
		>
			{selectedVisitor ? (
				<dl className="grid grid-cols-2 gap-3 text-sm">
					{[
						['Thời lượng ôn', formatDuration(selectedVisitor.seconds)],
						[
							'Ngày & Phiên',
							`${formatNumber(selectedVisitor.days)} ngày · ${formatNumber(selectedVisitor.sessions)} phiên`,
						],
						['Bộ thẻ đã mở', `${formatNumber(selectedVisitor.deckCount)} bộ thẻ`],
						['Lượt mở đáp án', formatNumber(selectedVisitor.reveals)],
					].map(([label, value]) => (
						<div key={label} className="rounded-lg border border-border bg-background p-3">
							<dt className="text-xs font-semibold text-muted">{label}</dt>
							<dd className="mt-1 font-semibold text-foreground tabular-nums">{value}</dd>
						</div>
					))}
				</dl>
			) : null}

			{!report.history.length ? (
				<p className="text-sm text-muted">Không có phiên phù hợp với bộ lọc đang chọn.</p>
			) : (
				<div className="space-y-3">
					{report.history.map((row) => (
						<article
							key={row.sessionId}
							className="rounded-xl border border-border bg-background p-4"
						>
							<div className="flex flex-wrap items-center justify-between gap-2">
								<p className="text-sm font-semibold text-foreground tabular-nums">
									{formatDateTimeVi(row.startedAt)} → {formatDateTimeVi(row.lastActivityAt)}
								</p>
								<AdminBadge tone={row.engaged ? 'success' : 'neutral'}>
									{row.engaged ? 'Đã học' : 'Chỉ mở xem'}
								</AdminBadge>
							</div>
							<p className="mt-1 text-xs font-semibold text-muted tabular-nums">
								Thời lượng ghi nhận: {formatDuration(row.seconds)}
							</p>
							<p className="mt-2 text-sm text-foreground">Bộ thẻ: {row.decks.join(' · ')}</p>
							<p className="mt-1 text-xs text-muted">Nguồn: {row.classes.join(' · ')}</p>
						</article>
					))}
				</div>
			)}

			{historyPages > 1 ? (
				<nav aria-label="Phân trang lịch sử" className={adminStyles.pagination}>
					<span className={adminStyles.meta}>
						Trang {filters.historyPage} / {historyPages} · {formatNumber(report.historyCount)} phiên
					</span>
					<div className="flex gap-2">
						{filters.historyPage > 1 ? (
							<Link
								scroll={false}
								className={`${adminStyles.button} ${adminStyles.secondary}`}
								href={recallReportHref(filters, {
									historyPage: filters.historyPage - 1,
									tab: activeTab,
								})}
							>
								← Trước
							</Link>
						) : null}
						{filters.historyPage < historyPages ? (
							<Link
								scroll={false}
								className={`${adminStyles.button} ${adminStyles.secondary}`}
								href={recallReportHref(filters, {
									historyPage: filters.historyPage + 1,
									tab: activeTab,
								})}
							>
								Tiếp →
							</Link>
						) : null}
					</div>
				</nav>
			) : null}
		</AnalyticsDetailDrawer>
	);
}
