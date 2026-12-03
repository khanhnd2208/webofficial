'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';

import pageStyles from '@/components/admin/AdminPages.module.css';
import { AdminButton, AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { Icon } from '@/components/ui/Icon';

interface PostFiltersProps {
	currentPublished?: string;
	currentTag?: string;
	currentCategory?: string;
	currentSearch?: string;
	currentSort?: string;
	currentDateFrom?: string;
	currentDateTo?: string;
	allTags: string[];
	allCategories: string[];
	shownCount: number;
	totalCount: number;
}

const STATUS_OPTIONS = [
	{ value: 'all', label: 'Tất cả' },
	{ value: 'true', label: 'Đã xuất bản' },
	{ value: 'false', label: 'Bản nháp' },
] as const;

const SORT_OPTIONS = [
	{ value: 'updated', label: 'Cập nhật gần nhất' },
	{ value: 'created', label: 'Mới tạo nhất' },
	{ value: 'oldest', label: 'Cũ nhất' },
	{ value: 'views', label: 'Nhiều lượt xem' },
	{ value: 'title', label: 'Theo tiêu đề A-Z' },
] as const;

function buildUrl(params: Record<string, string | undefined>) {
	const sp = new URLSearchParams();
	for (const [key, val] of Object.entries(params)) {
		if (
			val &&
			val !== 'all' &&
			!(key === 'sort' && val === 'updated') &&
			!(key === 'page' && val === '1')
		) {
			sp.set(key, val);
		}
	}
	const q = sp.toString();
	return `/admin/posts${q ? `?${q}` : ''}`;
}

export default function PostFilters({
	currentPublished = 'all',
	currentTag,
	currentCategory,
	currentSearch = '',
	currentSort = 'updated',
	currentDateFrom,
	currentDateTo,
	allTags,
	allCategories,
	shownCount,
	totalCount,
}: PostFiltersProps) {
	const router = useRouter();
	const [search, setSearch] = useState(currentSearch);
	const [showAdvanced, setShowAdvanced] = useState(
		!!(
			currentTag ||
			(currentCategory && currentCategory !== 'all') ||
			currentDateFrom ||
			currentDateTo
		),
	);

	const navigateWithFilters = useCallback(
		(overrides: Record<string, string | undefined>) => {
			const params = {
				published: currentPublished,
				tag: currentTag,
				category: currentCategory,
				search: currentSearch,
				sort: currentSort,
				dateFrom: currentDateFrom,
				dateTo: currentDateTo,
				page: '1',
				...overrides,
			};
			router.push(buildUrl(params));
		},
		[
			currentPublished,
			currentTag,
			currentCategory,
			currentSearch,
			currentSort,
			currentDateFrom,
			currentDateTo,
			router,
		],
	);

	function handleSearchSubmit(e: React.FormEvent) {
		e.preventDefault();
		navigateWithFilters({ search: search.trim() || undefined });
	}

	return (
		<>
			<nav aria-label="Lọc trạng thái bài viết" className={pageStyles.inboxTabsBar}>
				{STATUS_OPTIONS.map((opt) => (
					<Link
						key={opt.value}
						className={pageStyles.inboxTab}
						aria-current={currentPublished === opt.value ? 'true' : undefined}
						href={buildUrl({
							published: opt.value,
							tag: currentTag,
							category: currentCategory,
							search: currentSearch || undefined,
							sort: currentSort,
							dateFrom: currentDateFrom,
							dateTo: currentDateTo,
						})}
					>
						{opt.label}
					</Link>
				))}
			</nav>

			<div className={pageStyles.inboxFilterRow}>
				<form onSubmit={handleSearchSubmit} className="flex flex-1 items-center gap-2">
					<label className={pageStyles.inboxSearchBox}>
						<span className="sr-only">Tìm bài viết</span>
						<Icon name="search" size={14} className={pageStyles.inboxSearchIcon} />
						<input
							type="text"
							value={search}
							onChange={(e) => setSearch(e.target.value)}
							placeholder="Tìm bài viết…"
							className={pageStyles.inboxSearchInput}
						/>
					</label>
					<AdminButton type="submit" tone="secondary" size="sm">
						Tìm
					</AdminButton>
				</form>

				<select
					aria-label="Sắp xếp bài viết"
					value={currentSort || 'updated'}
					onChange={(e) => navigateWithFilters({ sort: e.target.value })}
					className={pageStyles.inboxSelect}
				>
					{SORT_OPTIONS.map((opt) => (
						<option key={opt.value} value={opt.value}>
							{opt.label}
						</option>
					))}
				</select>

				<AdminButton
					type="button"
					tone={showAdvanced ? 'primary' : 'secondary'}
					size="sm"
					icon="filter"
					onClick={() => setShowAdvanced((v) => !v)}
				>
					Bộ lọc
				</AdminButton>

				<span className={pageStyles.inboxCountMeta}>
					Hiển thị {shownCount} / {totalCount} bài viết
				</span>
			</div>

			{showAdvanced ? (
				<div className="flex flex-wrap items-end gap-3 border-b border-border bg-surface px-3.5 py-3">
					<label className={`${styles.field} min-w-36`}>
						Chủ đề
						<select
							value={currentCategory || 'all'}
							onChange={(e) =>
								navigateWithFilters({
									category: e.target.value === 'all' ? undefined : e.target.value,
								})
							}
							className={styles.control}
						>
							<option value="all">Tất cả chủ đề</option>
							{allCategories.map((c) => (
								<option key={c} value={c}>
									{c}
								</option>
							))}
						</select>
					</label>

					<label className={`${styles.field} min-w-36`}>
						Tag
						<select
							value={currentTag || ''}
							onChange={(e) => navigateWithFilters({ tag: e.target.value || undefined })}
							className={styles.control}
						>
							<option value="">Tất cả tags</option>
							{allTags.map((t) => (
								<option key={t} value={t}>
									{t}
								</option>
							))}
						</select>
					</label>

					<label className={styles.field}>
						Từ ngày
						<input
							type="date"
							value={currentDateFrom || ''}
							onChange={(e) => navigateWithFilters({ dateFrom: e.target.value || undefined })}
							className={styles.control}
						/>
					</label>

					<label className={styles.field}>
						Đến ngày
						<input
							type="date"
							value={currentDateTo || ''}
							onChange={(e) => navigateWithFilters({ dateTo: e.target.value || undefined })}
							className={styles.control}
						/>
					</label>

					<AdminLink href="/admin/posts" tone="quiet" size="sm">
						Xoá bộ lọc
					</AdminLink>
				</div>
			) : null}
		</>
	);
}
