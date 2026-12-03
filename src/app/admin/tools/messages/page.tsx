import Link from 'next/link';

import { AdminEmptyState, AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminBadge, AdminCard, AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { Icon } from '@/components/ui/Icon';
import { routes } from '@/config/routes';
import { auth } from '@/lib/auth';
import { getMessagesByUser } from '@/services/messageService';

export const dynamic = 'force-dynamic';

function formatDate(iso: string): string {
	return new Date(iso).toLocaleDateString('vi-VN', {
		day: '2-digit',
		month: '2-digit',
		year: 'numeric',
	});
}

export default async function AdminMessagesPage() {
	const session = await auth();
	const messages = session?.user ? await getMessagesByUser(session.user.id) : [];

	return (
		<div className={styles.page}>
			<AdminPageHeader
				title="Lời nhắn"
				badge={<AdminBadge>{messages.length} lời nhắn</AdminBadge>}
				description="Tạo lời nhắn, sinh mã QR và gắn vào thiệp. Người nhận mở qua /m/[slug]."
				actions={
					<AdminLink href={routes.admin.messagesNew} icon="plus" tone="primary" size="sm">
						Tạo lời nhắn
					</AdminLink>
				}
			/>

			{messages.length === 0 ? (
				<AdminEmptyState
					icon="contact"
					title="Chưa có lời nhắn nào"
					description="Tạo lời nhắn đầu tiên và in mã QR lên thiệp."
					action={{ href: routes.admin.messagesNew, label: 'Bắt đầu tạo' }}
				/>
			) : (
				<AdminCard title="Danh sách lời nhắn" count={messages.length}>
					<div className="overflow-x-auto">
						<table className={styles.table}>
							<thead>
								<tr>
									<th>Tiêu đề & đường dẫn</th>
									<th>Người nhận</th>
									<th>Trạng thái</th>
									<th className={styles.numeric}>Lượt đọc</th>
									<th className={styles.numeric}>Ngày tạo</th>
								</tr>
							</thead>
							<tbody>
								{messages.map((msg) => (
									<tr key={msg.slug}>
										<td>
											<div className="flex items-center gap-3">
												<div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-md border border-border bg-surface-secondary text-muted">
													{msg.coverImageUrl ? (
														<img
															src={msg.coverImageUrl}
															alt=""
															className="h-full w-full object-cover"
														/>
													) : (
														<Icon name="mail" size={16} />
													)}
												</div>
												<div className="min-w-0">
													<Link href={routes.admin.messageEdit(msg.slug)} className={styles.sender}>
														{msg.title}
													</Link>
													<p className={`${styles.meta} truncate`}>/m/{msg.slug}</p>
												</div>
											</div>
										</td>
										<td className="text-foreground-secondary">{msg.recipientName}</td>
										<td>
											<AdminBadge tone={msg.isPublished ? 'success' : 'warning'} dot>
												{msg.isPublished ? 'Đã xuất bản' : 'Bản nháp'}
											</AdminBadge>
										</td>
										<td className={styles.numeric}>{msg.viewCount.toLocaleString('vi-VN')}</td>
										<td className={`${styles.numeric} text-muted`}>{formatDate(msg.createdAt)}</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</AdminCard>
			)}
		</div>
	);
}
