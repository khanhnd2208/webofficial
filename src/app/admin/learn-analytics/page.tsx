import { redirect } from 'next/navigation';

import { AdminForbidden } from '@/components/admin/AdminForbidden';
import { AdminEmptyState, AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminLink } from '@/components/admin/AdminPrimitives';
import adminStyles from '@/components/admin/AdminStudio.module.css';
import { routes } from '@/config/routes';
import {
	getLearnOverviewReport,
	getLearnStudyLearnerReport,
	getLearnStudyReport,
	parseLearnAnalyticsRange,
} from '@/features/learn';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';

import { LearnCourseSection } from './LearnCourseSection';
import { LearnFilterBar } from './LearnFilterBar';
import { LearnOverviewSection } from './LearnOverviewSection';
import { LearnerStudyReport } from './LearnerStudyReport';
import type { LearnReportUrlState } from './reportPresentation';

export const dynamic = 'force-dynamic';

type Props = {
	searchParams: Promise<{
		course?: string;
		days?: string;
		start?: string;
		end?: string;
		tab?: string;
		page?: string;
		user?: string;
		sessionPage?: string;
	}>;
};

export default async function LearnAnalyticsPage({ searchParams }: Props) {
	const session = await auth();
	if (!session?.user)
		redirect(`${routes.login}?from=${encodeURIComponent(routes.admin.learnAnalytics)}`);
	if (session.user.role !== 'admin') return <AdminForbidden from={routes.admin.learnAnalytics} />;

	const query = await searchParams;
	const courses = await prisma.learnCourse.findMany({
		select: { id: true, slug: true, title: true },
		orderBy: [{ position: 'asc' }, { title: 'asc' }],
	});

	const range = parseLearnAnalyticsRange({
		days: query.days,
		start: query.start,
		end: query.end,
	});

	const hasCourseMatch = Boolean(query.course && courses.some((c) => c.slug === query.course));
	const selectedCourse =
		courses.length === 0
			? ''
			: query.course === 'all'
				? courses.length > 1
					? 'all'
					: courses[0]!.slug
				: hasCourseMatch
					? query.course!
					: courses.length > 1
						? 'all'
						: courses[0]!.slug;

	const isOverview = selectedCourse === 'all';
	const overviewReport =
		courses.length > 0 && isOverview ? await getLearnOverviewReport(range) : null;
	const courseReport =
		courses.length > 0 && !isOverview
			? await getLearnStudyReport(selectedCourse, range, Number(query.page ?? 1))
			: null;

	const selectedUser =
		typeof query.user === 'string' && query.user.length > 0 && query.user.length <= 128
			? query.user
			: undefined;
	const learnerReport =
		courseReport && selectedUser
			? await getLearnStudyLearnerReport(
					courseReport.course.slug,
					range,
					selectedUser,
					Number(query.sessionPage ?? 1),
				)
			: null;

	const urlState: LearnReportUrlState = {
		course: selectedCourse,
		days: range.presetDays,
		start: range.presetDays ? undefined : range.startIso,
		end: range.presetDays ? undefined : range.endIso,
		tab: query.tab,
		page: courseReport?.page ?? 1,
	};

	const activeTab = query.tab ?? (selectedUser ? 'learners' : 'overview');

	return (
		<div className={`${adminStyles.page} ${adminStyles.wide}`}>
			<AdminPageHeader
				title="Thống kê khóa học"
				description="Theo dõi người học thực tế, phễu hoàn thành bài giảng – câu hỏi phản biện và nhịp học theo giờ Việt Nam."
				actions={
					selectedCourse && selectedCourse !== 'all' ? (
						<>
							<AdminLink
								href={routes.learnCourse(selectedCourse)}
								icon="external"
								tone="quiet"
								size="sm"
							>
								Xem khóa
							</AdminLink>
							<AdminLink
								href={routes.learnStudio(selectedCourse)}
								icon="edit"
								tone="secondary"
								size="sm"
							>
								Mở Studio
							</AdminLink>
						</>
					) : null
				}
			/>

			<LearnFilterBar
				courses={courses}
				selectedCourse={selectedCourse}
				range={{
					startIso: range.startIso,
					endIso: range.endIso,
					spanDays: range.spanDays,
					presetDays: range.presetDays,
					prevStartIso: range.prevStartIso,
					prevEndIso: range.prevEndIso,
				}}
				activeTab={activeTab}
			/>

			{!courses.length ? (
				<div className="mt-6">
					<AdminEmptyState
						icon="analytics"
						title="Chưa có khóa học"
						description="Khi có khóa học, thống kê tương tác sẽ xuất hiện tại đây."
					/>
				</div>
			) : overviewReport ? (
				<LearnOverviewSection report={overviewReport} initialTab={query.tab} />
			) : courseReport ? (
				<>
					<LearnCourseSection report={courseReport} urlState={urlState} initialTab={activeTab} />
					{selectedUser ? <LearnerStudyReport report={learnerReport} urlState={urlState} /> : null}
				</>
			) : null}
		</div>
	);
}
