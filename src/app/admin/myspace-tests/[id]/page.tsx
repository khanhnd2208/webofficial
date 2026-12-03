import Link from 'next/link';
import { notFound } from 'next/navigation';

import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminBadge, AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { routes } from '@/config/routes';
import { myspaceTestsService } from '@/features/myspace-tests';

import SpaceTestForm from '../SpaceTestForm';

export const dynamic = 'force-dynamic';

export const metadata = {
	title: 'Sửa bài test | My Space Tests',
};

export default async function EditSpaceTestPage({ params }: { params: Promise<{ id: string }> }) {
	const { id } = await params;
	let test;
	try {
		test = await myspaceTestsService.getAdminTest(id);
	} catch {
		notFound();
	}

	return (
		<div className={styles.page}>
			<AdminPageHeader
				breadcrumbs={[{ label: 'Bài kiểm tra My Space', href: routes.admin.myspaceTests }]}
				title={test.title}
				badge={
					<AdminBadge tone={test.status === 'PUBLISHED' ? 'success' : 'warning'} dot>
						{test.status === 'PUBLISHED'
							? 'Đã xuất bản'
							: test.status === 'ARCHIVED'
								? 'Lưu trữ'
								: 'Nháp'}
					</AdminBadge>
				}
				description={
					<>
						{test.attachedQuestionCount} câu hỏi gắn · {test.questionCount} câu mỗi lần làm
						{test.status === 'PUBLISHED' ? (
							<>
								{' · '}
								<Link
									href={routes.mySpaceTestPlay(test.slug)}
									className="font-medium text-accent hover:underline"
								>
									{routes.mySpaceTestPlay(test.slug)}
								</Link>
							</>
						) : null}
					</>
				}
				actions={
					<AdminLink href={routes.admin.myspaceTests} icon="back" tone="quiet" size="sm">
						Danh sách
					</AdminLink>
				}
			/>
			<div className="max-w-3xl">
				<SpaceTestForm initial={test} />
			</div>
		</div>
	);
}
