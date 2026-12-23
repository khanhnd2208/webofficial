import Link from 'next/link';

import { McIcon } from '@/components/workspace/ui';
import { TeachingActiveClasses } from '@/components/teaching/admin/TeachingActiveClasses';
import { TeachingAppHeader } from '@/components/teaching/admin/TeachingAppHeader';
import { TeachingCourseCards } from '@/components/teaching/admin/TeachingCourseCards';
import { routes } from '@/config/routes';
import { listTeachingCourses, teacherScope } from '@/features/teaching';
import { getTeachingViewer } from '@/app/my-space/teaching/viewer';
import { getLecturerNames } from '@/services/userManagementService';

export const dynamic = 'force-dynamic';

export default async function MySpaceTeachingPage() {
	const viewer = await getTeachingViewer();
	if (!viewer) return null;
	const [courses, teacherNames] = await Promise.all([
		listTeachingCourses(teacherScope(viewer)),
		viewer.isAdmin ? getLecturerNames() : undefined,
	]);
	const activeCourses = courses.filter((course) => course.status === 'ACTIVE');
	const activeClasses = activeCourses.flatMap((course) =>
		course.classes.filter((item) => item.status === 'ACTIVE'),
	);
	const totalStudents = activeClasses.reduce((sum, item) => sum + item.studentCount, 0);
	const totalAtRisk = activeClasses.reduce((sum, item) => sum + item.atRiskCount, 0);
	const totalBanned = activeClasses.reduce((sum, item) => sum + item.bannedCount, 0);
	const totalWarnings = totalAtRisk + totalBanned;
	const totalDecks = courses.reduce((sum, course) => sum + course.deckCount, 0);
	const totalPublishedDecks = courses.reduce((sum, course) => sum + course.publishedDeckCount, 0);
	const totalTutorials = activeClasses.reduce((sum, item) => sum + item.tutorialCount, 0);

	return (
		<div className="mx-auto max-w-6xl py-6 sm:py-8">
			<TeachingAppHeader
				backHref={routes.home}
				backLabel="Trang chủ"
				eyebrow="Teaching"
				title={viewer.isAdmin ? 'Lớp và môn học' : 'Lớp của tôi'}
				description="Mở lớp để điểm danh, chấm CP hoặc chia sẻ link cho sinh viên."
				actions={
					viewer.isAdmin ? (
						<div className="flex flex-wrap items-center gap-2">
							<Link
								href={routes.mySpaceTeachingRecallAnalytics}
								className="teaching-icon-button min-h-11 text-xs font-semibold"
							>
								<McIcon name="bar_chart" size={16} />
								<span>Thống kê Active Recall</span>
							</Link>
							<Link
								href={routes.admin.home}
								className="teaching-icon-button min-h-11 text-xs font-semibold"
							>
								<McIcon name="dashboard" size={16} />
								<span>Quản trị</span>
							</Link>
							<Link href={routes.mySpaceTeachingNew} className="teaching-primary-action">
								<McIcon name="add" size={17} />
								<span>Tạo lớp</span>
							</Link>
						</div>
					) : null
				}
			/>
			<div className="mt-6 space-y-7 sm:mt-7">
				{courses.length > 0 ? (
					<section aria-label="Tổng quan giảng dạy" className="teaching-kpi-strip">
						<div className="teaching-kpi-card">
							<span className="teaching-kpi-label">Lớp đang dạy</span>
							<strong className="teaching-kpi-value">{activeClasses.length}</strong>
							<span className="teaching-kpi-sub">{activeCourses.length} môn đang hoạt động</span>
						</div>
						<div className="teaching-kpi-card">
							<span className="teaching-kpi-label">Tổng sinh viên</span>
							<strong className="teaching-kpi-value">{totalStudents}</strong>
							<span className="teaching-kpi-sub">
								{totalTutorials > 0
									? `${totalTutorials} nhóm tutorial đang mở`
									: 'Trên các lớp đang dạy'}
							</span>
						</div>
						<div className="teaching-kpi-card">
							<span className="teaching-kpi-label">Cảnh báo chuyên cần</span>
							<strong className={`teaching-kpi-value ${totalWarnings > 0 ? 'text-error' : ''}`}>
								{totalWarnings}
							</strong>
							<span className="teaching-kpi-sub">
								{totalWarnings > 0
									? `${totalBanned} cấm thi · ${totalAtRisk} sát ngưỡng`
									: 'Chưa có sinh viên cảnh báo'}
							</span>
						</div>
						<div className="teaching-kpi-card">
							<span className="teaching-kpi-label">Active Recall</span>
							<strong className="teaching-kpi-value">
								{totalPublishedDecks}
								<span className="text-sm font-medium text-ink-tertiary">/{totalDecks}</span>
							</strong>
							<span className="teaching-kpi-sub">Bộ thẻ đang công khai</span>
						</div>
					</section>
				) : null}
				<TeachingActiveClasses courses={courses} teacherNames={teacherNames} />
				<TeachingCourseCards courses={courses} />
			</div>
		</div>
	);
}
