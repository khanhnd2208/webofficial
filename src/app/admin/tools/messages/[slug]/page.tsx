import { notFound, redirect } from 'next/navigation';

import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminBadge, AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { routes } from '@/config/routes';
import { auth } from '@/lib/auth';
import { getMessageBySlugForOwner } from '@/services/messageService';

import MessageManageClient from './MessageManageClient';

export const dynamic = 'force-dynamic';

export default async function MessageManagePage({ params }: { params: Promise<{ slug: string }> }) {
	const session = await auth();
	if (!session?.user) redirect(`${routes.login}?from=${encodeURIComponent(routes.admin.messages)}`);

	const { slug } = await params;
	let message;

	try {
		message = await getMessageBySlugForOwner(slug, session.user.id);
	} catch {
		notFound();
	}

	const baseUrl = process.env.NEXT_PUBLIC_URL ?? 'https://toiladuykhanh.com';
	const publicUrl = `${baseUrl}/m/${message.slug}`;

	return (
		<div className={styles.page}>
			<AdminPageHeader
				breadcrumbs={[
					{ label: 'Công cụ', href: routes.admin.tools },
					{ label: 'Lời nhắn QR', href: routes.admin.messages },
				]}
				title={message.title}
				badge={
					<AdminBadge tone={message.isPublished ? 'success' : 'warning'} dot>
						{message.isPublished ? 'Đã xuất bản' : 'Bản nháp'}
					</AdminBadge>
				}
				description={`${message.viewCount.toLocaleString('vi-VN')} lượt đọc${message.hasPassword ? ' · Bảo vệ bằng mật khẩu' : ''}`}
				actions={
					<AdminLink href={routes.admin.messages} icon="back" tone="quiet" size="sm">
						Danh sách lời nhắn
					</AdminLink>
				}
			/>

			<MessageManageClient message={message} publicUrl={publicUrl} />
		</div>
	);
}
