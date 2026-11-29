'use client';

import Link from 'next/link';
import { Fragment, useMemo, useState } from 'react';

import {
	AnalyticsDistributionCard,
	AnalyticsInsights,
	AnalyticsKpiGrid,
	AnalyticsRhythmCard,
	AnalyticsTabs,
	AnalyticsTrendChart,
	analyticsStyles,
	formatDateTimeVi,
	formatDuration,
	formatNumber,
	formatPercent,
	formatShortDuration,
} from '@/components/admin/analytics';
import { AdminEmptyState } from '@/components/admin/AdminPageHeader';
import { AdminBadge } from '@/components/admin/AdminPrimitives';
import adminStyles from '@/components/admin/AdminStudio.module.css';
import type { LearnLearnerStatus, getLearnStudyReport } from '@/features/learn/studyAnalytics';
import { buildCourseInsights, type LearnSectionPace } from '@/features/learn/studyInsights';
import { learnReportHref, type LearnReportUrlState } from './reportPresentation';

type CourseReport = Awaited<ReturnType<typeof getLearnStudyReport>>;
type TabId = 'overview' | 'curriculum' | 'learners';
type CurriculumFilter = 'all' | 'READING' | 'DISCUSSION' | 'unused';
type LearnerFilter = 'all' | LearnLearnerStatus;
type LearnerSort = 'seconds' | 'progress' | 'days' | 'recent';

const PACE_BADGE: Record<
	LearnSectionPace,
	{ label: string; tone: 'neutral' | 'warning' | 'success' | 'accent' }
> = {
	unused: { label: 'Chưa có lượt', tone: 'neutral' },
	fast: { label: 'Đọc nhanh', tone: 'warning' },
	normal: { label: 'Ổn định', tone: 'success' },
	slow: { label: 'Dừng lâu', tone: 'accent' },
};

const LEARNER_STATUS_BADGE: Record<
	LearnLearnerStatus,
	{ label: string; tone: 'success' | 'accent' | 'warning' | 'neutral' }
> = {
	completed: { label: 'Hoàn thành', tone: 'success' },
	active: { label: 'Đang học', tone: 'accent' },
	browse_only: { label: 'Chỉ mở xem', tone: 'neutral' },
	dormant: { label: 'Ngủ đông', tone: 'warning' },
};

export function LearnCourseSection({
	report,
	urlState,
	initialTab = 'overview',
}: {
	report: CourseReport;
	urlState: LearnReportUrlState;
	initialTab?: string;
}) {
	const [tab, setTab] = useState<TabId>(
		initialTab === 'curriculum' || initialTab === 'learners' ? initialTab : 'overview',
	);
	const [curriculumFilter, setCurriculumFilter] = useState<CurriculumFilter>('all');
	const [learnerQuery, setLearnerQuery] = useState('');
	const [learnerStatus, setLearnerStatus] = useState<LearnerFilter>('all');
	const [learnerSort, setLearnerSort] = useState<LearnerSort>('seconds');

	const { totals, previousTotals, progressDistribution, range } = report;

	const dormantCount = useMemo(
		() => report.learners.filter((l) => l.status === 'dormant').length,
		[report.learners],
	);

	const insights = useMemo(() => {
		const raw = buildCourseInsights({
			visitors: totals.visitors,
			activeLearners: totals.activeLearners,
			discussionSectionCount: totals.discussionSectionCount,
			discussionLearners: totals.discussionLearners,
			sections: report.curriculum,
			dormantCount,
		});
		return raw.map((item) => {
			if (item.id === 'curriculum-dropoff' || item.id === 'pace-fast' || item.id === 'pace-slow') {
				return {
					...item,
					action: {
						label: item.action?.label ?? 'Xem lộ trình',
						onClick: () => {
							setCurriculumFilter('READING');
							setTab('curriculum');
						},
					},
				};
			}
			if (item.id === 'unused-sections') {
				return {
					...item,
					action: {
						label: item.action?.label ?? 'Xem mục chưa có lượt',
						onClick: () => {
							setCurriculumFilter('unused');
							setTab('curriculum');
						},
					},
				};
			}
			if (item.id === 'discussion-adoption') {
				return {
					...item,
					action: {
						label: item.action?.label ?? 'Xem mục phản biện',
						onClick: () => {
							setCurriculumFilter('DISCUSSION');
							setTab('curriculum');
						},
					},
				};
			}
			if (item.id === 'low-activation') {
				return {
					...item,
					action: {
						label: item.action?.label ?? 'Xem học viên chưa đọc',
						onClick: () => {
							setLearnerStatus('browse_only');
							setTab('learners');
						},
					},
				};
			}
			if (item.id === 'dormant-learners') {
				return {
					...item,
					action: {
						label: item.action?.label ?? 'Xem học viên ngủ đông',
						onClick: () => {
							setLearnerStatus('dormant');
							setTab('learners');
						},
					},
				};
			}
			return item;
		});
	}, [
		dormantCount,
		report.curriculum,
		totals.activeLearners,
		totals.discussionLearners,
		totals.discussionSectionCount,
		totals.visitors,
	]);

	const trendPoints = useMemo(
		() =>
			report.daily.map((row) => ({
				day: row.day,
				values: {
					learners: row.learners,
					seconds: row.seconds,
					sessions: row.sessions,
				},
			})),
		[report.daily],
	);

	const groupedCurriculum = useMemo(() => {
		const filtered = report.curriculum.filter((row) => {
			if (curriculumFilter === 'READING') return row.type === 'READING';
			if (curriculumFilter === 'DISCUSSION') return row.type === 'DISCUSSION';
			if (curriculumFilter === 'unused') return row.learners === 0;
			return true;
		});
		const groups: Array<{ lessonId: string; lessonTitle: string; rows: typeof filtered }> = [];
		for (const row of filtered) {
			const existing = groups.find((g) => g.lessonId === row.lessonId);
			if (existing) existing.rows.push(row);
			else groups.push({ lessonId: row.lessonId, lessonTitle: row.lessonTitle, rows: [row] });
		}
		return groups;
	}, [curriculumFilter, report.curriculum]);

	const visibleLearners = useMemo(() => {
		const needle = learnerQuery.trim().toLowerCase();
		const filtered = report.learners.filter((learner) => {
			if (learnerStatus !== 'all' && learner.status !== learnerStatus) return false;
			if (!needle) return true;
			return (
				learner.name.toLowerCase().includes(needle) ||
				learner.email.toLowerCase().includes(needle) ||
				learner.userId.toLowerCase().includes(needle)
			);
		});
		return [...filtered].sort((a, b) => {
			if (learnerSort === 'progress') return b.progressPercent - a.progressPercent;
			if (learnerSort === 'days') return b.activeDays - a.activeDays;
			if (learnerSort === 'recent') return b.lastActivityAt.localeCompare(a.lastActivityAt);
			return b.seconds - a.seconds;
		});
	}, [learnerQuery, learnerSort, learnerStatus, report.learners]);

	if (totals.visits === 0 && totals.completionsInPeriod === 0) {
		return (
			<div className="mt-6">
				<AdminEmptyState
					icon="analytics"
					title="Chưa có tương tác trong khoảng đã chọn"
					description="Thời gian chỉ được ghi khi một mục học đang mở, tab hiển thị và có hoạt động gần đây."
				/>
				<div className={`${adminStyles.chips} mt-4 justify-center`}>
					{[90, 365]
						.filter((value) => value > range.spanDays)
						.map((value) => (
							<Link
								key={value}
								className={adminStyles.chip}
								href={learnReportHref({ course: report.course.slug, days: value })}
							>
								Xem {value} ngày
							</Link>
						))}
				</div>
			</div>
		);
	}

	const totalTracked = Math.max(1, progressDistribution.totalTrackedLearners);

	return (
		<div className={`${analyticsStyles.stack} mt-5`}>
			<AnalyticsKpiGrid
				columns={4}
				items={[
					{
						id: 'active-learners',
						label: 'Người học thực tế',
						value: formatNumber(totals.activeLearners),
						note: `${formatPercent(totals.activeLearners, totals.visitors)} / ${formatNumber(totals.visitors)} tài khoản vào (${formatNumber(totals.visits)} phiên)`,
						current: totals.activeLearners,
						previous: previousTotals.activeLearners,
					},
					{
						id: 'total-time',
						label: 'Tổng thời lượng học',
						value: formatDuration(totals.totalSeconds),
						note: totals.activeLearners
							? `TB ${formatDuration(totals.averageSecondsPerActiveLearner)} / người học`
							: 'Chưa có thời gian học',
						current: totals.totalSeconds,
						previous: previousTotals.totalSeconds,
					},
					{
						id: 'completions',
						label: 'Hoàn thành mục',
						value: formatNumber(totals.completionsInPeriod),
						note: `${formatNumber(totals.completedCourseLearners)} học viên xong 100% khóa · ${formatNumber(totals.notesLearners)} người ghi chú`,
						current: totals.completionsInPeriod,
						previous: previousTotals.completionsInPeriod,
					},
					{
						id: 'habit',
						label: 'Học đều (≥ 2 ngày)',
						value: formatNumber(totals.multiDayLearners),
						note: `${formatNumber(totals.returningLearners)} quay lại từ kỳ trước${totals.discussionSectionCount > 0 ? ` · ${formatNumber(totals.discussionLearners)} xem Phản biện` : ''}`,
					},
				]}
			/>

			<AnalyticsInsights items={insights} />

			<AnalyticsTabs
				activeId={tab}
				onSelect={(next) => setTab(next as TabId)}
				tabs={[
					{ id: 'overview', label: 'Tổng quan & Xu hướng' },
					{ id: 'curriculum', label: 'Lộ trình Bài & Mục', count: report.curriculum.length },
					{ id: 'learners', label: 'Học viên', count: totals.visitors },
				]}
			/>

			{tab === 'overview' ? (
				<div className={analyticsStyles.stack}>
					<AnalyticsTrendChart
						title="Thời lượng và số người học theo ngày"
						points={trendPoints}
						metrics={[
							{ key: 'learners', label: 'Người học', formatValue: formatNumber },
							{
								key: 'seconds',
								label: 'Thời lượng',
								formatValue: formatDuration,
								formatAxis: formatShortDuration,
							},
							{ key: 'sessions', label: 'Phiên học', formatValue: formatNumber },
						]}
					/>
					<div className={analyticsStyles.twoCol}>
						<AnalyticsDistributionCard
							title="Phân bố tiến độ toàn khóa"
							subtitle={`Tính trên ${formatNumber(progressDistribution.totalTrackedLearners)} tài khoản từng vào khóa (${totals.sectionCount} bài giảng)`}
							total={progressDistribution.totalTrackedLearners}
							unitLabel="người"
							rows={[
								{
									id: 'done',
									label: 'Hoàn thành (100%)',
									count: progressDistribution.completed,
									tone: 'success',
								},
								{
									id: 'midway',
									label: 'Đang học (40–99%)',
									count: progressDistribution.midway,
									tone: 'accent',
								},
								{
									id: 'early',
									label: 'Mới bắt đầu (1–39%)',
									count: progressDistribution.early,
									tone: 'warning',
								},
								{
									id: 'zero',
									label: 'Chưa xong mục nào (0%)',
									count: progressDistribution.notStarted,
									tone: 'muted',
								},
							]}
						/>
						<AnalyticsRhythmCard
							title="Nhịp học tập của khóa (giờ Việt Nam)"
							unitLabel="phiên"
							rhythm={report.rhythm}
						/>
					</div>
				</div>
			) : null}

			{tab === 'curriculum' ? (
				<section aria-label="Phễu bài giảng và câu hỏi phản biện">
					<div className={analyticsStyles.tableToolbar}>
						<div className={adminStyles.chips} role="group" aria-label="Lọc loại mục">
							{(
								[
									['all', `Tất cả (${report.curriculum.length})`],
									[
										'READING',
										`Bài giảng (${report.curriculum.filter((r) => r.type === 'READING').length})`,
									],
									[
										'DISCUSSION',
										`Phản biện (${report.curriculum.filter((r) => r.type === 'DISCUSSION').length})`,
									],
									[
										'unused',
										`Chưa có lượt (${report.curriculum.filter((r) => r.learners === 0).length})`,
									],
								] as const
							).map(([key, label]) => (
								<button
									key={key}
									type="button"
									className={adminStyles.chip}
									aria-current={curriculumFilter === key ? 'true' : undefined}
									onClick={() => setCurriculumFilter(key)}
								>
									{label}
								</button>
							))}
						</div>
						<p className="text-xs text-muted">
							Sắp xếp theo đúng thứ tự giáo trình để quan sát độ rơi người đọc và nhịp đọc so với
							ước tính.
						</p>
					</div>

					<div className={adminStyles.tableWrap}>
						<table className={`${adminStyles.table} ${adminStyles.tableWide}`}>
							<thead>
								<tr>
									<th>Mục học</th>
									<th className={adminStyles.numeric}>Người đọc</th>
									<th className={adminStyles.numeric}>Hoàn thành (tích lũy)</th>
									<th className={adminStyles.numeric}>Ghi chú</th>
									<th className={adminStyles.numeric}>TB thực tế / Ước tính</th>
									<th>Nhịp đọc</th>
								</tr>
							</thead>
							<tbody>
								{groupedCurriculum.length === 0 ? (
									<tr>
										<td colSpan={6}>Không có mục nào khớp bộ lọc đang chọn.</td>
									</tr>
								) : (
									groupedCurriculum.map((group) => (
										<Fragment key={group.lessonId}>
											<tr>
												<td
													colSpan={6}
													className="bg-background py-2.5 text-xs font-semibold uppercase tracking-wide text-muted"
												>
													{group.lessonTitle}
												</td>
											</tr>
											{group.rows.map((row) => {
												const pace = PACE_BADGE[row.pace];
												const completionPct = Math.min(
													100,
													Math.round((row.completedCount / totalTracked) * 100),
												);
												return (
													<tr key={row.sectionId}>
														<td className={adminStyles.wrap}>
															<p className="font-medium text-foreground">{row.title}</p>
															<div className="mt-1 flex flex-wrap items-center gap-2">
																<AdminBadge tone={row.type === 'DISCUSSION' ? 'accent' : 'neutral'}>
																	{row.type === 'DISCUSSION' ? 'Phản biện' : 'Bài giảng'}
																</AdminBadge>
																<span className={adminStyles.meta}>
																	Ước tính {row.estimatedMinutes} phút
																</span>
															</div>
														</td>
														<td className={adminStyles.numeric}>
															<strong>{formatNumber(row.learners)}</strong>
															{row.seconds > 0 ? (
																<span className={`${adminStyles.meta} block`}>
																	Tổng {formatDuration(row.seconds)}
																</span>
															) : null}
														</td>
														<td className={adminStyles.numeric}>
															{row.type === 'READING' ? (
																<div className={analyticsStyles.meterCell}>
																	<span className={analyticsStyles.meterTrack} aria-hidden="true">
																		<span
																			className={analyticsStyles.meterFill}
																			data-tone={completionPct >= 70 ? 'success' : undefined}
																			style={{ width: `${completionPct}%` }}
																		/>
																	</span>
																	<span>
																		<strong>{formatNumber(row.completedCount)}</strong>
																		{row.completedInPeriod > 0 ? (
																			<span className="text-muted">
																				{' '}
																				(+{row.completedInPeriod})
																			</span>
																		) : null}
																	</span>
																</div>
															) : (
																<span className="text-muted">Tự chọn</span>
															)}
														</td>
														<td className={adminStyles.numeric}>
															{row.notesCount > 0 ? formatNumber(row.notesCount) : '—'}
														</td>
														<td className={adminStyles.numeric}>
															{row.learners > 0 ? (
																<>
																	<strong>{formatDuration(row.avgSeconds)}</strong>
																	<span className="text-muted"> / {row.estimatedMinutes}p</span>
																</>
															) : (
																'—'
															)}
														</td>
														<td>
															<AdminBadge tone={pace.tone}>{pace.label}</AdminBadge>
														</td>
													</tr>
												);
											})}
										</Fragment>
									))
								)}
							</tbody>
						</table>
					</div>
				</section>
			) : null}

			{tab === 'learners' ? (
				<section aria-label="Danh sách học viên">
					<div className={analyticsStyles.tableToolbar}>
						<div className="flex flex-1 flex-wrap items-center gap-2">
							<label className="sr-only" htmlFor="learn-learner-search">
								Tìm học viên
							</label>
							<input
								id="learn-learner-search"
								type="search"
								value={learnerQuery}
								onChange={(event) => setLearnerQuery(event.target.value)}
								placeholder="Tìm tên hoặc email học viên..."
								className={analyticsStyles.searchInput}
							/>
							<div className={adminStyles.chips} role="group" aria-label="Lọc trạng thái học viên">
								{(
									[
										['all', 'Tất cả'],
										['active', 'Đang học'],
										['completed', 'Hoàn thành'],
										['browse_only', 'Chỉ mở xem'],
										['dormant', 'Ngủ đông'],
									] as const
								).map(([key, label]) => (
									<button
										key={key}
										type="button"
										className={adminStyles.chip}
										aria-current={learnerStatus === key ? 'true' : undefined}
										onClick={() => setLearnerStatus(key)}
									>
										{label}
									</button>
								))}
							</div>
						</div>
						<label className="inline-flex items-center gap-2 text-xs font-semibold text-muted">
							Sắp xếp
							<select
								value={learnerSort}
								onChange={(event) => setLearnerSort(event.target.value as LearnerSort)}
								className={adminStyles.control}
							>
								<option value="seconds">Thời lượng giảm dần</option>
								<option value="progress">Tiến độ cao nhất</option>
								<option value="days">Nhiều ngày học nhất</option>
								<option value="recent">Hoạt động gần nhất</option>
							</select>
						</label>
					</div>

					<p className="mb-3 text-xs text-muted">
						Bấm vào tên học viên để mở ngăn kéo chi tiết tiến độ từng Bài, ngày có học và lịch sử
						phiên · Trang {report.page}/{report.totalPages}.
					</p>

					<div className={adminStyles.tableWrap}>
						<table className={`${adminStyles.table} ${adminStyles.tableWide}`}>
							<thead>
								<tr>
									<th>Học viên</th>
									<th>Trạng thái</th>
									<th className={adminStyles.numeric}>Thời lượng</th>
									<th className={adminStyles.numeric}>Ngày / Phiên</th>
									<th className={adminStyles.numeric}>Tiến độ khóa</th>
									<th className={adminStyles.numeric}>Ghi chú</th>
									<th className={adminStyles.numeric}>Gần nhất</th>
								</tr>
							</thead>
							<tbody>
								{visibleLearners.length === 0 ? (
									<tr>
										<td colSpan={7}>Không có học viên nào khớp bộ lọc đang chọn.</td>
									</tr>
								) : (
									visibleLearners.map((learner) => {
										const badge = LEARNER_STATUS_BADGE[learner.status];
										return (
											<tr key={learner.userId}>
												<td className={adminStyles.wrap}>
													<Link
														scroll={false}
														href={learnReportHref({
															...urlState,
															tab: 'learners',
															page: report.page,
															user: learner.userId,
															sessionPage: 1,
														})}
														className={adminStyles.sender}
													>
														{learner.name}
													</Link>
													<p className={adminStyles.meta}>{learner.email || learner.userId}</p>
												</td>
												<td>
													<AdminBadge tone={badge.tone}>{badge.label}</AdminBadge>
												</td>
												<td className={adminStyles.numeric}>
													<strong>{formatDuration(learner.seconds)}</strong>
												</td>
												<td className={adminStyles.numeric}>
													{formatNumber(learner.activeDays)} ngày · {formatNumber(learner.sessions)}{' '}
													phiên
												</td>
												<td className={adminStyles.numeric}>
													<div className={analyticsStyles.meterCell}>
														<span className={analyticsStyles.meterTrack} aria-hidden="true">
															<span
																className={analyticsStyles.meterFill}
																data-tone={learner.progressPercent >= 100 ? 'success' : undefined}
																style={{ width: `${learner.progressPercent}%` }}
															/>
														</span>
														<span>
															<strong>
																{learner.completedSections}/{learner.sectionCount}
															</strong>{' '}
															<span className="text-muted">({learner.progressPercent}%)</span>
														</span>
													</div>
													{learner.completedInPeriod > 0 ? (
														<span className={`${adminStyles.meta} block`}>
															+{learner.completedInPeriod} mục trong kỳ
														</span>
													) : null}
												</td>
												<td className={adminStyles.numeric}>
													{learner.notesCount > 0 ? formatNumber(learner.notesCount) : '—'}
												</td>
												<td className={adminStyles.numeric}>
													{formatDateTimeVi(learner.lastActivityAt)}
												</td>
											</tr>
										);
									})
								)}
							</tbody>
						</table>
					</div>

					{report.totalPages > 1 ? (
						<nav aria-label="Trang danh sách học viên" className={adminStyles.pagination}>
							<span className={adminStyles.meta}>
								Trang {report.page}/{report.totalPages}
							</span>
							<div className="flex gap-2">
								{report.page > 1 ? (
									<Link
										className={`${adminStyles.button} ${adminStyles.secondary}`}
										href={learnReportHref({
											...urlState,
											tab: 'learners',
											page: report.page - 1,
										})}
									>
										← Trang trước
									</Link>
								) : null}
								{report.page < report.totalPages ? (
									<Link
										className={`${adminStyles.button} ${adminStyles.secondary}`}
										href={learnReportHref({
											...urlState,
											tab: 'learners',
											page: report.page + 1,
										})}
									>
										Trang sau →
									</Link>
								) : null}
							</div>
						</nav>
					) : null}
				</section>
			) : null}
		</div>
	);
}
