'use client';

import Link from 'next/link';
import { useState } from 'react';

import {
	AnalyticsDetailDrawer,
	analyticsStyles,
	formatDateTimeVi,
	formatDayVi,
	formatDuration,
	formatNumber,
	formatPercent,
} from '@/components/admin/analytics';
import adminStyles from '@/components/admin/AdminStudio.module.css';
import type { getLearnStudyLearnerReport } from '@/features/learn';
import { learnReportHref, type LearnReportUrlState } from './reportPresentation';

type LearnerReport = Awaited<ReturnType<typeof getLearnStudyLearnerReport>>;

export function LearnerStudyReport({
	report,
	urlState,
}: {
	report: LearnerReport;
	urlState: LearnReportUrlState;
}) {
	const [showZeroDays, setShowZeroDays] = useState(false);

	const closeHref = learnReportHref({
		...urlState,
		user: undefined,
		sessionPage: undefined,
	});

	const visibleDays = report
		? [...report.daily].reverse().filter((day) => showZeroDays || day.seconds > 0)
		: [];
	const hiddenZeroCount = report ? report.daily.length - report.activeDays : 0;

	return (
		<AnalyticsDetailDrawer
			open
			headingId="learner-study-title"
			title={report ? `Chi tiết học viên: ${report.name}` : 'Chi tiết học viên'}
			subtitle={report ? report.email || report.userId : undefined}
			closeHref={closeHref}
			closeLabel="Đóng chi tiết"
		>
			{!report ? (
				<p className="text-sm text-muted">
					Không có phiên truy cập của học viên trong khóa học và khoảng thời gian này.
				</p>
			) : (
				<>
					<dl className="grid grid-cols-2 gap-3 text-sm">
						{[
							['Thời lượng trong kỳ', formatDuration(report.totalSeconds)],
							[
								'Ngày có học',
								`${formatNumber(report.activeDays)} ngày · TB ${formatDuration(report.averageSecondsPerActiveDay)}`,
							],
							[
								'Tiến độ khóa',
								`${report.completedSections}/${report.sectionCount} mục (${formatPercent(report.completedSections, report.sectionCount)})`,
							],
							[
								'Phiên & Ghi chú',
								`${formatNumber(report.sessionCount)} phiên · ${formatNumber(report.notesCount)} ghi chú`,
							],
						].map(([label, value]) => (
							<div key={label} className="rounded-lg border border-border bg-background p-3">
								<dt className="text-xs font-semibold text-muted">{label}</dt>
								<dd className="mt-1 font-semibold text-foreground tabular-nums">{value}</dd>
							</div>
						))}
					</dl>

					{report.lessonProgress.length > 0 ? (
						<section aria-label="Tiến độ theo từng bài">
							<h3 className="text-sm font-semibold text-foreground">Tiến độ theo từng Bài</h3>
							<ul className={`${analyticsStyles.barList} mt-3`}>
								{report.lessonProgress.map((lesson) => {
									const pct = lesson.requiredCount
										? Math.round((lesson.completedCount / lesson.requiredCount) * 100)
										: 0;
									return (
										<li key={lesson.lessonId} className={analyticsStyles.barRow}>
											<span className={analyticsStyles.barLabel} title={lesson.title}>
												{lesson.title}
											</span>
											<span className={analyticsStyles.barTrack} aria-hidden="true">
												<span
													className={analyticsStyles.barFill}
													data-tone={pct >= 100 ? 'success' : undefined}
													style={{ width: `${pct}%` }}
												/>
											</span>
											<span className={analyticsStyles.barValue}>
												<strong>
													{lesson.completedCount}/{lesson.requiredCount}
												</strong>
												{lesson.seconds > 0 ? ` · ${formatDuration(lesson.seconds)}` : ''}
											</span>
										</li>
									);
								})}
							</ul>
						</section>
					) : null}

					<section aria-label="Ngày học và nội dung đã tương tác">
						<div className="flex flex-wrap items-center justify-between gap-2">
							<h3 className="text-sm font-semibold text-foreground">
								Ngày có học ({formatNumber(report.activeDays)} ngày)
							</h3>
							{hiddenZeroCount > 0 ? (
								<button
									type="button"
									className="text-xs font-semibold text-accent underline underline-offset-4"
									onClick={() => setShowZeroDays((v) => !v)}
								>
									{showZeroDays
										? 'Chỉ hiện ngày có học'
										: `Hiện thêm ${formatNumber(hiddenZeroCount)} ngày 0 giây`}
								</button>
							) : null}
						</div>
						{visibleDays.length === 0 ? (
							<p className="mt-2 rounded-lg border border-border bg-background p-3 text-sm text-muted">
								Học viên chỉ mở khóa học trong khoảng này, chưa có thời gian đọc mục nào.
							</p>
						) : (
							<div className={`${adminStyles.tableWrap} mt-3`}>
								<table className={adminStyles.table}>
									<thead>
										<tr>
											<th>Ngày</th>
											<th className={adminStyles.numeric}>Thời lượng</th>
											<th>Mục đã tương tác</th>
										</tr>
									</thead>
									<tbody>
										{visibleDays.map((day) => (
											<tr key={day.day}>
												<td className="whitespace-nowrap">
													<time dateTime={day.day}>{formatDayVi(day.day)}</time>
												</td>
												<td className={adminStyles.numeric}>{formatDuration(day.seconds)}</td>
												<td>
													{day.sections.length ? (
														<details>
															<summary className="cursor-pointer font-medium">
																{day.sectionCount} mục
															</summary>
															<ul className="mt-2 space-y-1 text-xs text-muted">
																{day.sections.map((section) => (
																	<li key={section.sectionId}>
																		{section.title} · {formatDuration(section.seconds)}
																	</li>
																))}
															</ul>
														</details>
													) : (
														'—'
													)}
												</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						)}
					</section>

					<section aria-label="Lịch sử phiên truy cập">
						<h3 className="text-sm font-semibold text-foreground">
							Thời điểm truy cập · trang {report.page}/{report.totalPages}
						</h3>
						<p className="mt-1 text-xs text-muted">
							Giờ Việt Nam. Khoảng giữa bắt đầu và hoạt động cuối có thể bao gồm thời gian nghỉ.
						</p>
						<div className={`${adminStyles.tableWrap} mt-3`}>
							<table className={adminStyles.table}>
								<thead>
									<tr>
										<th>Bắt đầu</th>
										<th>Hoạt động cuối</th>
										<th className={adminStyles.numeric}>Thời lượng</th>
									</tr>
								</thead>
								<tbody>
									{report.sessions.map((session) => (
										<tr key={session.id}>
											<td className="whitespace-nowrap">
												<time dateTime={session.startedAt}>
													{formatDateTimeVi(session.startedAt)}
												</time>
											</td>
											<td className="whitespace-nowrap">
												<time dateTime={session.lastActivityAt}>
													{formatDateTimeVi(session.lastActivityAt)}
												</time>
											</td>
											<td className={adminStyles.numeric}>{formatDuration(session.seconds)}</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
						{report.totalPages > 1 ? (
							<nav aria-label="Trang phiên truy cập" className="mt-3 flex gap-4 text-sm">
								{report.page > 1 ? (
									<Link
										scroll={false}
										className="font-semibold text-accent underline underline-offset-4"
										href={learnReportHref({
											...urlState,
											user: report.userId,
											sessionPage: report.page - 1,
										})}
									>
										← Phiên trước
									</Link>
								) : null}
								{report.page < report.totalPages ? (
									<Link
										scroll={false}
										className="font-semibold text-accent underline underline-offset-4"
										href={learnReportHref({
											...urlState,
											user: report.userId,
											sessionPage: report.page + 1,
										})}
									>
										Phiên sau →
									</Link>
								) : null}
							</nav>
						) : null}
					</section>
				</>
			)}
		</AnalyticsDetailDrawer>
	);
}
