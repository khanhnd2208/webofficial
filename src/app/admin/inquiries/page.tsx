import Link from 'next/link';
import { redirect } from 'next/navigation';

import { AdminEmptyState, AdminPageHeader } from '@/components/admin/AdminPageHeader';
import pageStyles from '@/components/admin/AdminPages.module.css';
import { AdminBadge, AdminButton, AdminLink } from '@/components/admin/AdminPrimitives';
import { InquiryBadge } from '@/components/admin/InquiryBadges';
import { InquiryStatusChips } from '@/components/admin/InquiryStatusChips';
import {
	adminDate,
	excerpt,
	inquiryListHref,
	inquiryQuery,
	relativeTime,
	type InquiryQuery,
} from '@/components/admin/inquiryNavigation';
import styles from '@/components/admin/AdminStudio.module.css';
import { Icon } from '@/components/ui/Icon';
import { routes } from '@/config/routes';
import {
	INQUIRY_TYPES,
	INQUIRY_TYPE_LABELS,
	type InquiryStatus,
	type InquiryType,
} from '@/features/inquiries/constants';
import { countInquiriesByStatus, listInquiries } from '@/services/inquiryService';

import { requireAdmin } from '../requireAdmin';

export const dynamic = 'force-dynamic';

export default async function AdminInquiriesPage({
	searchParams,
}: {
	searchParams?: Promise<InquiryQuery>;
}) {
	const denied = await requireAdmin();
	if (denied) return denied;

	const sp = (await searchParams) ?? {};
	const normalized = new URLSearchParams(inquiryQuery(sp).slice(1));
	const requestedPage = Number(normalized.get('page') ?? 1);
	const status = (normalized.get('status') as InquiryStatus | null) ?? undefined;
	const inquiryType = (normalized.get('inquiryType') as InquiryType | null) ?? undefined;
	const search = normalized.get('search') ?? undefined;
	const failedNotification = normalized.get('notice') === 'failed';
	const filter = {
		status,
		inquiryType,
		search,
		...(failedNotification ? { failedNotification: true as const } : {}),
	};
	const [result, counts] = await Promise.all([
		listInquiries({ page: requestedPage, limit: 20, ...filter }),
		countInquiriesByStatus({ search, inquiryType, failedNotification }),
	]);
	if (requestedPage > result.totalPages) {
		redirect(inquiryListHref(sp, result.totalPages));
	}
	const page = requestedPage;
	const filtered = Boolean(status || inquiryType || search || failedNotification);
	const detailHref = (id: string) =>
		`${routes.admin.inquiries}/${encodeURIComponent(id)}${inquiryQuery(sp)}`;
	const emptyTitle =
		result.total > 0
			? 'Trang này không còn liên hệ'
			: filtered
				? 'Không tìm thấy liên hệ phù hợp'
				: 'Chưa có lời nhắn nào';
	const rangeStart = result.items.length ? (page - 1) * 20 + 1 : 0;
	const rangeEnd = result.items.length ? rangeStart + result.items.length - 1 : 0;
	const showNoticeColumn = result.items.some((item) => item.adminEmailStatus === 'failed');

	return (
		<div className={styles.page}>
			<AdminPageHeader
				title="Hộp thư liên hệ"
				badge={
					counts.all > 0 ? (
						<AdminBadge tone={counts.byStatus.NEW > 0 ? 'accent' : 'neutral'}>
							{counts.all.toLocaleString('vi-VN')} liên hệ
						</AdminBadge>
					) : null
				}
				description="Tiếp nhận, phân loại và theo dõi trạng thái xử lý lời nhắn từ biểu mẫu liên hệ."
			/>

			<div className={styles.stack}>
				{failedNotification ? (
					<p className={styles.alert} role="status">
						<span className="font-medium">Chỉ hiện liên hệ có thông báo gửi lỗi</span>
						<AdminLink
							href={inquiryListHref({ ...sp, notice: undefined }, 1)}
							tone="secondary"
							size="sm"
						>
							Bỏ lọc này
						</AdminLink>
					</p>
				) : null}

				<div className={pageStyles.inboxShell}>
					<InquiryStatusChips query={sp} counts={counts} />

					<form className={pageStyles.inboxFilterRow} method="get" action={routes.admin.inquiries}>
						{status ? <input type="hidden" name="status" value={status} /> : null}
						{failedNotification ? <input type="hidden" name="notice" value="failed" /> : null}
						<label className={pageStyles.inboxSearchBox}>
							<span className="sr-only">Tìm kiếm</span>
							<Icon name="search" size={14} className={pageStyles.inboxSearchIcon} />
							<input
								name="search"
								defaultValue={search ?? ''}
								placeholder="Tìm tên, email, tổ chức, nội dung…"
								className={pageStyles.inboxSearchInput}
							/>
						</label>
						<label className="inline-flex items-center">
							<span className="sr-only">Chủ đề</span>
							<select
								name="inquiryType"
								defaultValue={inquiryType ?? ''}
								className={pageStyles.inboxSelect}
							>
								<option value="">Mọi chủ đề</option>
								{INQUIRY_TYPES.map((type) => (
									<option key={type} value={type}>
										{INQUIRY_TYPE_LABELS[type]}
									</option>
								))}
							</select>
						</label>
						<AdminButton type="submit" icon="filter" size="sm">
							Áp dụng
						</AdminButton>
						{filtered ? (
							<AdminLink href={routes.admin.inquiries} tone="quiet" size="sm">
								Xóa bộ lọc
							</AdminLink>
						) : null}
						{result.items.length ? (
							<p className={pageStyles.inboxCountMeta} role="status">
								Hiển thị {rangeStart}–{rangeEnd} trong {result.total} liên hệ
							</p>
						) : null}
					</form>

					{!result.items.length ? (
						<div className="p-6">
							<AdminEmptyState
								title={emptyTitle}
								description={
									result.total > 0
										? 'Về trang đầu để tiếp tục xem danh sách.'
										: filtered
											? 'Thử thay đổi hoặc xóa bộ lọc.'
											: 'Lời nhắn từ biểu mẫu liên hệ sẽ xuất hiện ở đây.'
								}
								action={
									result.total > 0
										? { href: inquiryListHref(sp, 1), label: 'Về trang đầu' }
										: filtered
											? { href: routes.admin.inquiries, label: 'Xóa bộ lọc' }
											: undefined
								}
							/>
						</div>
					) : (
						<>
							<div className={styles.desktopInbox}>
								<div className={pageStyles.inboxTableFlush}>
									<table className={styles.table}>
										<caption className="sr-only">Danh sách liên hệ</caption>
										<thead>
											<tr>
												<th scope="col">Người gửi</th>
												<th scope="col">Lời nhắn</th>
												<th scope="col">Trạng thái</th>
												{showNoticeColumn ? <th scope="col">Thông báo</th> : null}
												<th scope="col" className={styles.numeric}>
													Ngày gửi
												</th>
											</tr>
										</thead>
										<tbody>
											{result.items.map((item) => (
												<tr key={item.id}>
													<td>
														<Link className={styles.sender} href={detailHref(item.id)}>
															{item.status === 'NEW' ? (
																<span className={styles.dot} aria-hidden="true" />
															) : null}
															{item.name}
														</Link>
														<p className={`${styles.meta} mt-0.5`}>
															{item.organization || item.email}
														</p>
													</td>
													<td>
														<div className="flex items-center gap-2">
															<span className={pageStyles.topicTag}>
																{INQUIRY_TYPE_LABELS[item.inquiryType]}
															</span>
														</div>
														<p className={`${styles.meta} ${styles.excerpt} mt-1`}>
															{excerpt(item.context)}
														</p>
													</td>
													<td>
														<InquiryBadge status={item.status} />
													</td>
													{showNoticeColumn ? (
														<td>
															{item.adminEmailStatus === 'failed' ? (
																<span className={styles.warningLabel}>Thông báo lỗi</span>
															) : null}
														</td>
													) : null}
													<td className={`${styles.numeric} text-muted`}>
														<time dateTime={item.createdAt} title={adminDate(item.createdAt)}>
															{relativeTime(item.createdAt)}
														</time>
													</td>
												</tr>
											))}
										</tbody>
									</table>
								</div>
							</div>

							<div className={`${styles.mobileInbox} p-3`}>
								{result.items.map((item) => (
									<article key={item.id} className={styles.panel}>
										<Link className={styles.sender} href={detailHref(item.id)}>
											{item.status === 'NEW' ? (
												<span className={styles.dot} aria-hidden="true" />
											) : null}
											{item.name}
										</Link>
										<p className="mt-1.5 text-xs font-medium text-foreground-secondary">
											{INQUIRY_TYPE_LABELS[item.inquiryType]}
										</p>
										<p className={`${styles.meta} ${styles.excerpt} mt-1`}>
											{excerpt(item.context)}
										</p>
										<div className="mt-2.5 flex flex-wrap items-center gap-2">
											<time
												dateTime={item.createdAt}
												title={adminDate(item.createdAt)}
												className={styles.meta}
											>
												{relativeTime(item.createdAt)}
											</time>
											<InquiryBadge status={item.status} />
											{item.adminEmailStatus === 'failed' ? (
												<span className={styles.warningLabel}>Thông báo lỗi</span>
											) : null}
										</div>
									</article>
								))}
							</div>
						</>
					)}

					{result.totalPages > 1 && result.items.length > 0 ? (
						<nav aria-label="Phân trang" className={pageStyles.inboxFooter}>
							<span className={styles.meta}>
								Trang {page}/{result.totalPages}
							</span>
							<div className="flex gap-2">
								{page > 1 ? (
									<AdminLink href={inquiryListHref(sp, page - 1)} icon="back" size="sm">
										Trước
									</AdminLink>
								) : null}
								{page < result.totalPages ? (
									<AdminLink href={inquiryListHref(sp, page + 1)} size="sm">
										Sau
									</AdminLink>
								) : null}
							</div>
						</nav>
					) : null}
				</div>
			</div>
		</div>
	);
}
