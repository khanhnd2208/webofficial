import Link from 'next/link';

import { AdminEmptyState, AdminPageHeader } from '@/components/admin/AdminPageHeader';
import pageStyles from '@/components/admin/AdminPages.module.css';
import {
	AdminBadge,
	AdminKpiStrip,
	AdminLink,
	AdminStat,
} from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { Icon } from '@/components/ui/Icon';
import {
	getAdminDashboardStats,
	getAdminPosts,
	getAllCategoriesAdmin,
	getAllTagsAdmin,
} from '@/services/postService';

import AdminPostActions from './AdminPostActions';
import PostFilters from './PostFilters';

export const dynamic = 'force-dynamic';

export default async function AdminPostsPage({
	searchParams,
}: {
	searchParams?: Promise<{
		page?: string;
		published?: string;
		tag?: string;
		category?: string;
		search?: string;
		sort?: string;
		dateFrom?: string;
		dateTo?: string;
	}>;
}) {
	const sp = searchParams ? await searchParams : undefined;
	const page = Math.max(1, Number(sp?.page ?? '1') || 1);
	const published = (sp?.published ?? 'all') as 'all' | 'true' | 'false';
	const tag = sp?.tag || undefined;
	const category = sp?.category || undefined;
	const search = sp?.search || undefined;
	const sort = sp?.sort || undefined;
	const dateFrom = sp?.dateFrom || undefined;
	const dateTo = sp?.dateTo || undefined;
	const limit = 20;

	const [result, stats, allTags, allCategories] = await Promise.all([
		getAdminPosts(page, limit, published, { tag, category, search, sort, dateFrom, dateTo }),
		getAdminDashboardStats(),
		getAllTagsAdmin(),
		getAllCategoriesAdmin(),
	]);

	const hasActiveFilters = !!(
		tag ||
		(category && category !== 'all') ||
		search ||
		dateFrom ||
		dateTo
	);

	return (
		<div className={styles.page}>
			<AdminPageHeader
				title="Bài viết"
				badge={<AdminBadge>{stats.totalPosts} bài</AdminBadge>}
				description="Tạo, sửa, xuất bản và theo dõi bài viết, ghi chép."
				actions={
					<>
						<AdminLink href="/bai-viet" icon="external" tone="quiet" size="sm" external>
							Xem ghi chép
						</AdminLink>
						<AdminLink href="/admin/posts/create" icon="plus" tone="primary" size="sm">
							Viết bài mới
						</AdminLink>
					</>
				}
			/>

			<div className={styles.stack}>
				<AdminKpiStrip columns={5} ariaLabel="Thống kê bài viết">
					<AdminStat label="Tổng bài" value={stats.totalPosts} note="Tất cả trạng thái" />
					<AdminStat
						label="Đã xuất bản"
						value={stats.published}
						note="Đang hiển thị"
						badge={
							<AdminBadge tone="success" dot>
								Công khai
							</AdminBadge>
						}
					/>
					<AdminStat label="Bản nháp" value={stats.drafts} note="Chưa xuất bản" />
					<AdminStat
						label="Lượt xem"
						value={stats.totalViews.toLocaleString('vi-VN')}
						note="Tổng lượt đọc"
					/>
					<AdminStat
						label="Reactions"
						value={stats.totalReactions.toLocaleString('vi-VN')}
						note="Tổng tương tác"
					/>
				</AdminKpiStrip>

				<div className={pageStyles.inboxShell}>
					<PostFilters
						currentPublished={published}
						currentTag={tag}
						currentCategory={category}
						currentSearch={search}
						currentSort={sort}
						currentDateFrom={dateFrom}
						currentDateTo={dateTo}
						allTags={allTags}
						allCategories={allCategories}
						shownCount={result.items.length}
						totalCount={result.total}
					/>

					{hasActiveFilters ? (
						<div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface px-3.5 py-2 text-xs text-muted">
							<span>Đang lọc:</span>
							{search ? <AdminBadge tone="accent">Tìm: &ldquo;{search}&rdquo;</AdminBadge> : null}
							{tag ? <AdminBadge>Tag: {tag}</AdminBadge> : null}
							{category && category !== 'all' ? <AdminBadge>Chủ đề: {category}</AdminBadge> : null}
							{dateFrom ? <AdminBadge>Từ: {dateFrom}</AdminBadge> : null}
							{dateTo ? <AdminBadge>Đến: {dateTo}</AdminBadge> : null}
							<Link href="/admin/posts" className="ml-auto font-medium text-accent hover:underline">
								Xoá bộ lọc
							</Link>
						</div>
					) : null}

					{result.items.length === 0 ? (
						<div className="p-6">
							<AdminEmptyState
								icon="posts"
								title="Không tìm thấy bài viết"
								description={
									hasActiveFilters
										? 'Thử thay đổi bộ lọc hoặc từ khoá tìm kiếm.'
										: 'Bắt đầu viết bài đầu tiên.'
								}
								action={
									hasActiveFilters
										? { href: '/admin/posts', label: 'Xoá bộ lọc' }
										: { href: '/admin/posts/create', label: 'Tạo bài viết' }
								}
							/>
						</div>
					) : (
						<div className={pageStyles.inboxTableFlush}>
							<table className={styles.table}>
								<thead>
									<tr>
										<th>Bài viết</th>
										<th className="hidden md:table-cell">Chủ đề</th>
										<th className="hidden lg:table-cell">Tương tác</th>
										<th className="hidden sm:table-cell">Cập nhật</th>
										<th className={styles.numeric}>Thao tác</th>
									</tr>
								</thead>
								<tbody>
									{result.items.map((p) => {
										const readingTime = Math.max(1, Math.round((p.wordCount || 0) / 200));
										const totalReactions =
											(p.reactions?.like || 0) +
											(p.reactions?.love || 0) +
											(p.reactions?.fire || 0) +
											(p.reactions?.clap || 0);
										return (
											<tr key={p.id}>
												<td>
													<div className="flex flex-wrap items-center gap-2">
														<Link href={`/admin/posts/${p.id}/edit`} className={styles.sender}>
															{p.title}
														</Link>
														{p.isPinned ? <AdminBadge tone="accent">Ghim</AdminBadge> : null}
														<AdminBadge tone={p.isPublished ? 'success' : 'warning'} dot>
															{p.isPublished ? 'Đã xuất bản' : 'Bản nháp'}
														</AdminBadge>
													</div>
													{p.summary ? (
														<p className={`${styles.meta} ${styles.excerpt} mt-0.5`}>{p.summary}</p>
													) : null}
													{p.tags.length > 0 ? (
														<div className="mt-1.5 flex flex-wrap gap-1">
															{p.tags.slice(0, 4).map((t) => (
																<span key={t} className={pageStyles.topicTag}>
																	{t}
																</span>
															))}
															{p.tags.length > 4 ? (
																<span className={styles.meta}>+{p.tags.length - 4}</span>
															) : null}
														</div>
													) : null}
												</td>

												<td className="hidden md:table-cell">
													<span className={pageStyles.topicTag}>{p.category}</span>
												</td>

												<td className="hidden lg:table-cell">
													<div className="flex items-center gap-3 text-xs text-muted tabular-nums">
														<span title="Lượt xem" className="inline-flex items-center gap-1">
															<Icon name="visibility" size={13} />
															{(p.views || 0).toLocaleString('vi-VN')}
														</span>
														{totalReactions > 0 ? (
															<span title="Reactions" className="inline-flex items-center gap-1">
																<Icon name="favorite" size={13} />
																{totalReactions}
															</span>
														) : null}
														<span title="Thời gian đọc" className="inline-flex items-center gap-1">
															<Icon name="schedule" size={13} />
															{readingTime}p
														</span>
													</div>
												</td>

												<td className="hidden sm:table-cell">
													<div className="text-xs text-muted tabular-nums">
														<div>{new Date(p.updatedAt).toLocaleDateString('vi-VN')}</div>
														{p.publishedAt ? (
															<div className="text-success">
																Xuất bản {new Date(p.publishedAt).toLocaleDateString('vi-VN')}
															</div>
														) : null}
													</div>
												</td>

												<td>
													<div className="flex justify-end">
														<AdminPostActions
															id={p.id}
															slug={p.slug}
															title={p.title}
															isPublished={p.isPublished}
														/>
													</div>
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					)}

					{result.totalPages > 1 ? (
						<nav aria-label="Phân trang" className={pageStyles.inboxFooter}>
							<span className={styles.meta}>
								Trang {result.page}/{result.totalPages}
							</span>
							<div className="flex gap-2">
								{result.page > 1 ? (
									<AdminLink
										size="sm"
										href={buildAdminUrl({
											published,
											tag,
											category,
											search,
											sort,
											dateFrom,
											dateTo,
											page: result.page - 1,
										})}
									>
										← Trước
									</AdminLink>
								) : null}
								{result.page < result.totalPages ? (
									<AdminLink
										size="sm"
										href={buildAdminUrl({
											published,
											tag,
											category,
											search,
											sort,
											dateFrom,
											dateTo,
											page: result.page + 1,
										})}
									>
										Sau →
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

function buildAdminUrl(params: {
	published?: string;
	tag?: string;
	category?: string;
	search?: string;
	sort?: string;
	dateFrom?: string;
	dateTo?: string;
	page?: number;
}) {
	const sp = new URLSearchParams();
	if (params.published && params.published !== 'all') sp.set('published', params.published);
	if (params.tag) sp.set('tag', params.tag);
	if (params.category && params.category !== 'all') sp.set('category', params.category);
	if (params.search) sp.set('search', params.search);
	if (params.sort && params.sort !== 'updated') sp.set('sort', params.sort);
	if (params.dateFrom) sp.set('dateFrom', params.dateFrom);
	if (params.dateTo) sp.set('dateTo', params.dateTo);
	if (params.page && params.page > 1) sp.set('page', String(params.page));
	const q = sp.toString();
	return `/admin/posts${q ? `?${q}` : ''}`;
}
