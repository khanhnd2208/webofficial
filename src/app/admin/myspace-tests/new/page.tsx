import Link from 'next/link';

import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { routes } from '@/config/routes';

import SpaceTestForm from '../SpaceTestForm';

export const metadata = {
	title: 'Tạo bài test | My Space Tests',
};

export default function NewSpaceTestPage() {
	return (
		<div className={styles.page}>
			<AdminPageHeader
				breadcrumbs={[{ label: 'Bài kiểm tra My Space', href: routes.admin.myspaceTests }]}
				title="Tạo bài test"
				description={
					<>
						Chọn môn, đặt tên và số câu. Khuyến nghị dùng{' '}
						<Link
							href={routes.admin.myspaceQuestionsImport}
							className="font-medium text-accent hover:underline"
						>
							import thông minh
						</Link>{' '}
						để tạo bài kèm câu hỏi.
					</>
				}
				actions={
					<AdminLink href={routes.admin.myspaceTests} icon="back" tone="quiet" size="sm">
						Danh sách
					</AdminLink>
				}
			/>
			<div className="max-w-3xl">
				<SpaceTestForm />
			</div>
		</div>
	);
}
