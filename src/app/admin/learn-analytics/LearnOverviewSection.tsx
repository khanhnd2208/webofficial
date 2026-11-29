'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import {
	AnalyticsInsights,
	AnalyticsKpiGrid,
	AnalyticsRhythmCard,
	AnalyticsTabs,
	AnalyticsTrendChart,
	analyticsStyles,
	formatDuration,
	formatNumber,
	formatPercent,
	formatShortDuration,
} from '@/components/admin/analytics';
import { AdminEmptyState } from '@/components/admin/AdminPageHeader';
import { AdminBadge } from '@/components/admin/AdminPrimitives';
import adminStyles from '@/components/admin/AdminStudio.module.css';
import { buildAllCoursesInsights } from '@/features/learn/studyInsights';
import type { LearnOverviewReport } from '@/features/learn/studyOverviewReport';
import { learnReportHref } from './reportPresentation';

const COURSE_STATUS_BADGE: Record<
	string,
	{ label: string; tone: 'success' | 'neutral' | 'warning' }
> = {
	PUBLISHED: { label: 'Đã xuất bản', tone: 'success' },
	DRAFT: { label: 'Bản nháp', tone: 'warning' },
	ARCHIVED: { label: 'Lưu trữ', tone: 'neutral' },
};

export function LearnOverviewSection({
	report,
	initialTab = 'overview',
}: {
	report: LearnOverviewReport;
	initialTab?: string;
}) {
	const router = useRouter();
	const [tab, setTab] = useState<'overview' | 'courses'>(
		initialTab === 'courses' ? 'courses' : 'overview',
	);
	const { totals, previousTotals, range } = report;

	const baseRange = useMemo(
		() => ({
			days: range.presetDays,
			start: range.presetDays ? undefined : range.startIso,
			end: range.presetDays ? undefined : range.endIso,
		}),
		[range.endIso, range.presetDays, range.startIso],
	);

	const insights = useMemo(() => {
		const raw = buildAllCoursesInsights({
			visitors: totals.visitors,
			activeLearners: totals.activeLearners,
			courses: report.courses,
		});
		const topCourse = [...report.courses]
			.filter((c) => c.status === 'PUBLISHED' && c.activeLearners > 0)
			.sort((a, b) => b.activeLearners - a.activeLearners || b.totalSeconds - a.totalSeconds)[0];

		return raw.map((item) => {
			if (item.id === 'top-course' && topCourse) {
				return {
					...item,
					action: {
						label: 'Mở chi tiết khóa',
						href: learnReportHref({ course: topCourse.slug, ...baseRange }),
					},
				};
			}
			if (item.id === 'idle-courses') {
				return {
					...item,
					action: { label: 'Xem bảng khóa học', onClick: () => setTab('courses') },
				};
			}
			return item;
		});
	}, [baseRange, report.courses, totals.activeLearners, totals.visitors]);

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

	if (totals.visits === 0 && totals.completionsInPeriod === 0) {
		return (
			<div className="mt-6">
				<AdminEmptyState
					icon="analytics"
					title="Chưa có tương tác học tập trong khoảng đã chọn"
					description="Thử mở rộng khoảng ngày để xem bức tranh dài hạn của tất cả khóa học."
				/>
				<div className={`${adminStyles.chips} mt-4 justify-center`}>
					{[90, 365]
						.filter((value) => value > range.spanDays)
						.map((value) => (
							<Link
								key={value}
								className={adminStyles.chip}
								href={learnReportHref({ course: 'all', days: value })}
							>
								Xem {value} ngày
							</Link>
						))}
				</div>
			</div>
		);
	}

	return (
		<div className={`${analyticsStyles.stack} mt-5`}>
			<AnalyticsKpiGrid
				columns={4}
				items={[
					{
						id: 'active-learners',
						label: 'Người học thực tế',
						value: formatNumber(totals.activeLearners),
						note: `${formatPercent(totals.activeLearners, totals.visitors)} / ${formatNumber(totals.visitors)} tài khoản vào khóa`,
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
						label: 'Lượt hoàn thành mục',
						value: formatNumber(totals.completionsInPeriod),
						note: `${formatNumber(totals.publishedCourseCount)} khóa đang mở · ${formatNumber(totals.discussionLearners)} người xem Phản biện`,
						current: totals.completionsInPeriod,
						previous: previousTotals.completionsInPeriod,
					},
					{
						id: 'habit',
						label: 'Học đều (≥ 2 ngày)',
						value: formatNumber(totals.multiDayLearners),
						note: `${formatNumber(totals.returningLearners)} người quay lại từ kỳ trước`,
					},
				]}
			/>

			<AnalyticsInsights items={insights} />

			<AnalyticsTabs
				activeId={tab}
				onSelect={(next) => setTab(next as 'overview' | 'courses')}
				tabs={[
					{ id: 'overview', label: 'Tổng quan & Xu hướng' },
					{ id: 'courses', label: 'So sánh khóa học', count: report.courses.length },
				]}
			/>

			{tab === 'overview' ? (
				<div className={analyticsStyles.stack}>
					<AnalyticsTrendChart
						title="Xu hướng học tập toàn hệ thống theo ngày"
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
					<AnalyticsRhythmCard
						title="Nhịp học tập toàn hệ thống (giờ Việt Nam)"
						unitLabel="phiên"
						rhythm={report.rhythm}
					/>
				</div>
			) : (
				<div className={adminStyles.tableWrap}>
					<table className={`${adminStyles.table} ${adminStyles.tableWide}`}>
						<caption className="sr-only">So sánh tương tác giữa các khóa học</caption>
						<thead>
							<tr>
								<th>Khóa học</th>
								<th>Trạng thái</th>
								<th className={adminStyles.numeric}>Người học / Vào khóa</th>
								<th className={adminStyles.numeric}>Thời lượng</th>
								<th className={adminStyles.numeric}>TB / người học</th>
								<th className={adminStyles.numeric}>Hoàn thành mục</th>
								<th className={adminStyles.numeric}>Xong 100% khóa</th>
								<th className={adminStyles.numeric}>Phản biện</th>
							</tr>
						</thead>
						<tbody>
							{report.courses.map((course) => {
								const badge = COURSE_STATUS_BADGE[course.status] ?? {
									label: course.status,
									tone: 'neutral' as const,
								};
								const href = learnReportHref({ course: course.slug, ...baseRange });
								return (
									<tr key={course.id}>
										<td className={adminStyles.wrap}>
											<Link
												href={href}
												className={adminStyles.sender}
												onClick={(event) => {
													event.preventDefault();
													router.push(href);
												}}
											>
												{course.title}
											</Link>
											<p className={adminStyles.meta}>
												{course.readingSectionCount} bài giảng
												{course.discussionSectionCount > 0
													? ` · ${course.discussionSectionCount} phản biện`
													: ''}
											</p>
										</td>
										<td>
											<AdminBadge tone={badge.tone}>{badge.label}</AdminBadge>
										</td>
										<td className={adminStyles.numeric}>
											<strong>{formatNumber(course.activeLearners)}</strong>
											<span className="text-muted">
												{' '}
												/ {formatNumber(course.visitors)} (
												{formatPercent(course.activeLearners, course.visitors)})
											</span>
										</td>
										<td className={adminStyles.numeric}>{formatDuration(course.totalSeconds)}</td>
										<td className={adminStyles.numeric}>
											{course.activeLearners
												? formatDuration(course.avgSecondsPerActiveLearner)
												: '—'}
										</td>
										<td className={adminStyles.numeric}>
											{formatNumber(course.completionsInPeriod)}
										</td>
										<td className={adminStyles.numeric}>
											{formatNumber(course.completedCourseLearners)}
										</td>
										<td className={adminStyles.numeric}>
											{course.discussionSectionCount > 0
												? formatNumber(course.discussionLearners)
												: '—'}
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			)}
		</div>
	);
}
