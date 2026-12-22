import type { Metadata } from 'next';

import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import LearnCourseAdminList from '@/components/learn/LearnCourseAdminList';
import NewCourseButton from '@/components/learn/NewCourseButton';
import { routes } from '@/config/routes';
import { listLearnCoursesForAdmin } from '@/features/learn/adminCatalog';

import { requireAdmin } from '../requireAdmin';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Khóa học tự học | Admin' };

/** Every self-paced course, whatever its status. Writing happens in Studio, opened from a row. */
export default async function AdminLearnCoursesPage() {
	const denied = await requireAdmin();
	if (denied) return denied;

	const courses = await listLearnCoursesForAdmin();

	return (
		<div className={styles.page}>
			<AdminPageHeader
				title="Khóa học tự học"
				description="Tạo khóa mới, mở Studio để soạn bài và xem khóa nào đang mở cho người học."
				actions={
					<>
						<AdminLink href={routes.admin.learnAnalytics} icon="analytics" size="sm">
							Thống kê
						</AdminLink>
						<NewCourseButton />
					</>
				}
			/>
			<LearnCourseAdminList courses={courses} />
		</div>
	);
}
