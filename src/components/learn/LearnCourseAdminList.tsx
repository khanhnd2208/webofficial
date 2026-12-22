'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import { AdminEmptyState } from '@/components/admin/AdminPageHeader';
import pageStyles from '@/components/admin/AdminPages.module.css';
import { AdminBadge, AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { Icon } from '@/components/ui/Icon';
import { routes } from '@/config/routes';
import type { AdminLearnCourse } from '@/features/learn/adminCatalog';
import { absoluteWhen, relativeWhen } from '@/features/learn/formatWhen';
import { normalizeSearch } from '@/features/learn/search';

const FILTERS = [
	{ id: 'ALL', label: 'Tất cả' },
	{ id: 'DRAFT', label: 'Bản nháp' },
	{ id: 'PUBLISHED', label: 'Đã xuất bản' },
	{ id: 'ARCHIVED', label: 'Lưu trữ' },
] as const;

const STATUS = {
	DRAFT: { label: 'Bản nháp', tone: 'warning' },
	PUBLISHED: { label: 'Đã xuất bản', tone: 'success' },
	ARCHIVED: { label: 'Lưu trữ', tone: 'neutral' },
} as const;

export default function LearnCourseAdminList({ courses }: { courses: AdminLearnCourse[] }) {
	const [filter, setFilter] = useState<(typeof FILTERS)[number]['id']>('ALL');
	const [query, setQuery] = useState('');
	const counts = useMemo(() => {
		const tally = { ALL: courses.length, DRAFT: 0, PUBLISHED: 0, ARCHIVED: 0 };
		for (const course of courses) tally[course.status] += 1;
		return tally;
	}, [courses]);
	const needle = normalizeSearch(query.trim());
	const visible = courses.filter(
		(course) =>
			(filter === 'ALL' || course.status === filter) &&
			(!needle || normalizeSearch(course.title).includes(needle)),
	);

	return (
		<section className={pageStyles.inboxShell} aria-label="Danh sách khóa học">
			<div className={pageStyles.inboxTabsBar} role="group" aria-label="Lọc theo trạng thái">
				{FILTERS.map((item) => (
					<button
						key={item.id}
						type="button"
						className={pageStyles.inboxTab}
						aria-current={filter === item.id ? 'true' : undefined}
						onClick={() => setFilter(item.id)}
					>
						{item.label} <span className={pageStyles.inboxTabCount}>{counts[item.id]}</span>
					</button>
				))}
			</div>
			<div className={pageStyles.inboxFilterRow}>
				<label className={pageStyles.inboxSearchBox}>
					<span className="sr-only">Tìm khóa học</span>
					<Icon name="search" size={14} className={pageStyles.inboxSearchIcon} />
					<input
						type="text"
						className={pageStyles.inboxSearchInput}
						value={query}
						placeholder="Tìm khóa học…"
						onChange={(event) => setQuery(event.target.value)}
					/>
				</label>
				<span className={pageStyles.inboxCountMeta}>
					{visible.length} / {courses.length} khóa
				</span>
			</div>
			{visible.length ? (
				<div className={pageStyles.inboxTableFlush}>
					<table className={styles.table}>
						<thead>
							<tr>
								<th>Khóa học</th>
								<th className="hidden sm:table-cell">Trạng thái</th>
								<th className="hidden md:table-cell">Nội dung</th>
								<th className="hidden lg:table-cell">Sửa lần cuối</th>
								<th>
									<span className="sr-only">Thao tác</span>
								</th>
							</tr>
						</thead>
						<tbody>
							{visible.map((course) => (
								<tr key={course.id}>
									<td>
										<Link href={routes.learnStudio(course.slug)} className={styles.sender}>
											{course.title}
										</Link>
										<p className={`${styles.meta} sm:hidden`}>{STATUS[course.status].label}</p>
									</td>
									<td className="hidden sm:table-cell">
										<AdminBadge tone={STATUS[course.status].tone} dot>
											{STATUS[course.status].label}
										</AdminBadge>
									</td>
									<td className={`${styles.meta} hidden tabular-nums md:table-cell`}>
										{course.lessonCount} bài · {course.sectionCount} mục · {course.questionCount}{' '}
										câu phản biện
									</td>
									<td
										className={`${styles.meta} hidden lg:table-cell`}
										title={absoluteWhen(course.lastEditedAt)}
									>
										{relativeWhen(course.lastEditedAt)}
									</td>
									<td>
										<div className="flex justify-end gap-1.5">
											<AdminLink href={routes.learnCourse(course.slug)} tone="quiet" size="sm">
												Xem
											</AdminLink>
											<AdminLink href={routes.learnStudio(course.slug)} icon="edit" size="sm">
												Soạn
											</AdminLink>
										</div>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			) : (
				<div className="p-6">
					<AdminEmptyState
						icon="courses"
						title={courses.length ? 'Không có khóa học phù hợp' : 'Chưa có khóa học nào'}
						description={
							courses.length
								? 'Thử từ khóa khác hoặc chọn lại trạng thái.'
								: 'Bấm “Tạo khóa học” để bắt đầu soạn khóa đầu tiên.'
						}
					/>
				</div>
			)}
		</section>
	);
}
