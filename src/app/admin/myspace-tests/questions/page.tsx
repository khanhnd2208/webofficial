import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminBadge, AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { AdminTabs } from '@/components/admin/AdminTabs';
import { routes } from '@/config/routes';
import { myspaceTestsService } from '@/features/myspace-tests';

import QuestionsClient from './QuestionsClient';

export const dynamic = 'force-dynamic';

export const metadata = {
	title: 'Ngân hàng câu hỏi | My Space Tests',
};

export default async function QuestionsPage({
	searchParams,
}: {
	searchParams: Promise<{ subjectId?: string; topic?: string; q?: string }>;
}) {
	const sp = await searchParams;
	const [{ items, total }, meta] = await Promise.all([
		myspaceTestsService.listQuestions({
			subjectId: sp.subjectId,
			topic: sp.topic,
			q: sp.q,
			take: 100,
		}),
		myspaceTestsService.getFilterMeta(),
	]);

	return (
		<div className={`${styles.page} ${styles.wide}`}>
			<AdminPageHeader
				breadcrumbs={[{ label: 'Bài kiểm tra My Space', href: routes.admin.myspaceTests }]}
				title="Ngân hàng câu hỏi"
				badge={<AdminBadge>{total.toLocaleString('vi-VN')} câu</AdminBadge>}
				actions={
					<AdminLink href={routes.admin.myspaceQuestionsImport} tone="primary" size="sm">
						Import thông minh
					</AdminLink>
				}
			/>

			<div className={styles.stack}>
				<AdminTabs
					ariaLabel="Mục Bài kiểm tra My Space"
					activeId="questions"
					tabs={[
						{ id: 'tests', label: 'Bài test', href: routes.admin.myspaceTests },
						{
							id: 'questions',
							label: 'Ngân hàng câu hỏi',
							count: total,
							href: routes.admin.myspaceQuestions,
						},
						{ id: 'subjects', label: 'Môn học', href: routes.admin.myspaceSubjects },
						{ id: 'analytics', label: 'Thống kê làm bài', href: routes.admin.myspaceTestAnalytics },
					]}
				/>

				<QuestionsClient
					initialItems={items}
					subjects={meta.subjects}
					topicsBySubjectId={meta.topicsBySubjectId}
					initialSubjectId={sp.subjectId ?? ''}
					initialTopic={sp.topic ?? ''}
					initialQ={sp.q ?? ''}
				/>
			</div>
		</div>
	);
}
