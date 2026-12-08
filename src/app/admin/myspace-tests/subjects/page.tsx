import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminBadge } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { AdminTabs } from '@/components/admin/AdminTabs';
import { routes } from '@/config/routes';
import { myspaceTestsService } from '@/features/myspace-tests';

import SubjectsClient from './SubjectsClient';

export const dynamic = 'force-dynamic';

export const metadata = {
	title: 'Môn học | My Space Tests',
};

export default async function SubjectsPage() {
	const subjects = await myspaceTestsService.listSubjects();

	return (
		<div className={styles.page}>
			<AdminPageHeader
				breadcrumbs={[{ label: 'Bài kiểm tra My Space', href: routes.admin.myspaceTests }]}
				title="Môn học"
				badge={<AdminBadge>{subjects.length} môn</AdminBadge>}
				description="Tạo, đổi tên hoặc xóa môn. Không xóa được môn đang có bài test."
			/>

			<div className={styles.stack}>
				<AdminTabs
					ariaLabel="Mục Bài kiểm tra My Space"
					activeId="subjects"
					tabs={[
						{ id: 'tests', label: 'Bài test', href: routes.admin.myspaceTests },
						{ id: 'questions', label: 'Ngân hàng câu hỏi', href: routes.admin.myspaceQuestions },
						{
							id: 'subjects',
							label: 'Môn học',
							count: subjects.length,
							href: routes.admin.myspaceSubjects,
						},
						{ id: 'analytics', label: 'Thống kê làm bài', href: routes.admin.myspaceTestAnalytics },
					]}
				/>

				<SubjectsClient initial={subjects} />
			</div>
		</div>
	);
}
