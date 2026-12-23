'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import { TeachingSectionHeading } from '../ui/TeachingElements';
import { McIcon } from '@/components/workspace/ui';
import { routes } from '@/config/routes';
import { compareTeachingClasses } from '@/features/teaching/domain/displayOrder';
import type { TeachingClassListItem, TeachingCourseListItem } from '@/features/teaching/types';

/** Active classes across every course, grouped by newest term and naturally ordered by code. */
export function collectActiveClasses(courses: TeachingCourseListItem[]): TeachingClassListItem[] {
	return courses
		.filter((course) => course.status === 'ACTIVE')
		.flatMap((course) => course.classes)
		.filter((row) => row.status === 'ACTIVE')
		.sort(compareTeachingClasses);
}

function studentPagePath(row: TeachingClassListItem) {
	return row.publicSlug && row.attendanceVisible
		? routes.teachingPublicClass(row.publicSlug)
		: null;
}

function CopyStudentLink({ path, classCode }: { path: string; classCode: string }) {
	const [copied, setCopied] = useState(false);
	return (
		<button
			type="button"
			className="teaching-icon-button min-h-9 min-w-9 sm:min-h-8 sm:min-w-8"
			aria-label={
				copied ? `Đã sao chép link lớp ${classCode}` : `Sao chép link sinh viên lớp ${classCode}`
			}
			title={copied ? 'Đã sao chép' : 'Sao chép link sinh viên'}
			onClick={async () => {
				try {
					await navigator.clipboard.writeText(`${window.location.origin}${path}`);
					setCopied(true);
					window.setTimeout(() => setCopied(false), 1800);
				} catch {
					window.prompt('Sao chép link sinh viên', `${window.location.origin}${path}`);
				}
			}}
		>
			<McIcon name={copied ? 'check' : 'link'} size={15} />
		</button>
	);
}

const QUICK_TABS = [
	{ id: 'attendance', label: 'Điểm danh' },
	{ id: 'cp', label: 'Điểm CP' },
	{ id: 'summary', label: 'Tổng kết' },
	{ id: 'students', label: 'Sinh viên' },
] as const;

export function TeachingActiveClasses({
	courses,
	teacherNames = {},
}: {
	courses: TeachingCourseListItem[];
	/** Lecturer names by account id, for an admin who looks after everyone's classes. */
	teacherNames?: Record<string, string>;
}) {
	const classes = useMemo(() => collectActiveClasses(courses), [courses]);
	const [courseFilter, setCourseFilter] = useState<string>('all');

	const courseFilters = useMemo(() => {
		const map = new Map<string, { code: string; name: string; count: number }>();
		for (const row of classes) {
			const existing = map.get(row.courseId);
			if (existing) {
				existing.count += 1;
			} else {
				map.set(row.courseId, { code: row.courseCode, name: row.courseName, count: 1 });
			}
		}
		return Array.from(map.entries());
	}, [classes]);

	const visibleClasses = useMemo(
		() =>
			courseFilter === 'all' ? classes : classes.filter((row) => row.courseId === courseFilter),
		[classes, courseFilter],
	);

	if (classes.length === 0) return null;

	return (
		<section aria-labelledby="teaching-active-classes-title" data-testid="teaching-active-classes">
			<div className="mb-4 flex flex-wrap items-end justify-between gap-3">
				<TeachingSectionHeading
					id="teaching-active-classes-title"
					icon="class"
					title="Lớp đang dạy"
					description="Mở nhanh sổ điểm danh, chấm CP hoặc sao chép link cho sinh viên."
					count={visibleClasses.length}
				/>
				{courseFilters.length > 1 && courseFilters.length <= 6 ? (
					<div
						className="flex flex-wrap items-center gap-1.5"
						role="group"
						aria-label="Lọc lớp theo môn"
					>
						<button
							type="button"
							className="teaching-filter-pill"
							data-active={courseFilter === 'all'}
							aria-pressed={courseFilter === 'all'}
							onClick={() => setCourseFilter('all')}
						>
							Tất cả ({classes.length})
						</button>
						{courseFilters.map(([courseId, meta]) => (
							<button
								key={courseId}
								type="button"
								className="teaching-filter-pill"
								data-active={courseFilter === courseId}
								aria-pressed={courseFilter === courseId}
								title={meta.name}
								onClick={() => setCourseFilter(courseId)}
							>
								{meta.code} ({meta.count})
							</button>
						))}
					</div>
				) : courseFilters.length > 6 ? (
					<label className="inline-flex min-w-0 max-w-full items-center gap-2 text-xs text-ink-secondary">
						<span className="sr-only">Lọc lớp theo môn</span>
						<select
							aria-label="Lọc lớp theo môn"
							className="mc-input min-w-0 max-w-full"
							value={courseFilter}
							onChange={(event) => setCourseFilter(event.target.value)}
						>
							<option value="all">Tất cả môn ({classes.length})</option>
							{courseFilters.map(([courseId, meta]) => (
								<option key={courseId} value={courseId}>
									{meta.code} · {meta.name} ({meta.count})
								</option>
							))}
						</select>
					</label>
				) : null}
			</div>
			<ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{visibleClasses.map((row) => {
					const classCode = row.classCode ?? row.groupNo;
					const warnings = row.atRiskCount + row.bannedCount;
					const publicPath = studentPagePath(row);
					const totalWeeks = Math.max(1, row.totalWeeks);
					const progressPercent = Math.min(100, Math.round((row.sessionsTaken / totalWeeks) * 100));
					const warningDetail =
						warnings > 0
							? `${row.bannedCount} cấm thi, ${row.atRiskCount} sắp vượt ngưỡng vắng`
							: undefined;

					return (
						<li
							key={row.id}
							className="teaching-class-row flex flex-col overflow-hidden rounded-xl border border-border/80 bg-surface transition-colors hover:border-border-hover"
						>
							<div className="flex flex-1 items-stretch">
								<Link
									href={routes.mySpaceTeachingClassTab(row.id, 'attendance')}
									className="flex min-w-0 flex-1 flex-col px-4 py-3.5 transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
									data-testid={`teaching-active-class-${row.id}`}
								>
									<div className="flex items-center justify-between gap-2">
										<p className="truncate font-mono text-xs font-bold uppercase tracking-wider text-accent">
											{row.courseCode} · Lớp {classCode}
										</p>
										<span
											className="teaching-status shrink-0 text-xs"
											data-tone={publicPath ? 'ok' : 'muted'}
										>
											{publicPath ? 'Chia sẻ' : 'Riêng tư'}
										</span>
									</div>
									<p
										className="mt-1 truncate text-sm font-semibold text-ink"
										title={row.courseName}
									>
										{row.courseName}
									</p>
									<p className="mt-0.5 truncate text-xs text-ink-secondary" title={row.term}>
										{row.term}
									</p>
									{row.teacherUserId && teacherNames[row.teacherUserId] ? (
										<p className="mt-0.5 truncate text-xs text-ink-secondary">
											Giáo viên: {teacherNames[row.teacherUserId]}
										</p>
									) : null}
									<div className="mt-3 space-y-1.5">
										<div className="flex items-center justify-between gap-2 text-xs text-ink-secondary">
											<span className="tabular-nums">
												Tiến độ{' '}
												<strong className="font-semibold text-ink">
													{row.sessionsTaken}/{row.totalWeeks}
												</strong>{' '}
												buổi
											</span>
											{row.averageTotal !== null ? (
												<span className="tabular-nums text-ink-tertiary">
													TB {row.averageTotal.toFixed(1)}
												</span>
											) : null}
										</div>
										<div className="teaching-progress-track" aria-hidden="true">
											<div
												className="teaching-progress-fill"
												style={{ width: `${progressPercent}%` }}
											/>
										</div>
									</div>
									<div className="mt-3 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-ink-secondary">
										<span className="tabular-nums">
											<strong className="font-semibold text-ink">{row.studentCount}</strong> sinh
											viên
										</span>
										{row.tutorialCount > 1 ? (
											<span className="tabular-nums text-ink-tertiary">
												· {row.tutorialCount} tutorial
											</span>
										) : null}
										{warnings > 0 ? (
											<span
												title={warningDetail}
												className="ml-auto rounded-full bg-error/10 px-2 py-0.5 text-xs font-semibold text-error tabular-nums"
											>
												{warnings} cảnh báo
											</span>
										) : null}
									</div>
								</Link>
								<div className="flex shrink-0 flex-col items-center justify-center gap-1.5 border-l border-border/60 bg-surface-sunken/35 px-1.5 py-2">
									{publicPath ? (
										<>
											<CopyStudentLink path={publicPath} classCode={classCode} />
											<Link
												href={publicPath}
												target="_blank"
												className="teaching-icon-button min-h-9 min-w-9 sm:min-h-8 sm:min-w-8"
												aria-label={`Mở trang sinh viên lớp ${classCode}`}
												title="Mở trang sinh viên"
											>
												<McIcon name="open_in_new" size={15} />
											</Link>
										</>
									) : (
										<Link
											href={routes.mySpaceTeachingClassTab(row.id, 'share')}
											className="teaching-icon-button min-h-9 min-w-9 sm:min-h-8 sm:min-w-8"
											aria-label={`Lớp ${classCode} chưa chia sẻ — mở cài đặt trang sinh viên`}
											title="Chưa chia sẻ cho sinh viên"
										>
											<McIcon name="lock" size={15} />
										</Link>
									)}
								</div>
							</div>
							<div className="flex flex-wrap items-center gap-1 border-t border-border/60 bg-surface-sunken/50 px-2.5 py-1.5">
								{QUICK_TABS.map((tab) => (
									<Link
										key={tab.id}
										href={routes.mySpaceTeachingClassTab(row.id, tab.id)}
										className="rounded-md px-2 py-1 text-xs font-medium text-ink-secondary transition-colors hover:bg-paper hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
									>
										{tab.label}
									</Link>
								))}
							</div>
						</li>
					);
				})}
			</ul>
		</section>
	);
}
