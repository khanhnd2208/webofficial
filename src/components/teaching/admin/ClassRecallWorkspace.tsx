'use client';

import { TeachingIcon } from '../ui/TeachingIcon';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useTeachingLeaveGuard } from './useTeachingLeaveGuard';

import { teachingApi } from '@/components/teaching/admin/api';
import { routes } from '@/config/routes';
import type { TeachingClassRecallAssignment } from '@/features/teaching/types';
import { useTeachingAdmin, useTeachingReadOnly } from '@/components/teaching/TeachingAccess';

function deckStatusTone(status: TeachingClassRecallAssignment['status']) {
	if (status === 'PUBLISHED') return { label: 'Công khai', tone: 'ok' as const };
	if (status === 'ARCHIVED') return { label: 'Lưu trữ', tone: 'muted' as const };
	return { label: 'Bản nháp', tone: 'warning' as const };
}

export function ClassRecallWorkspace({
	classId,
	courseId,
	initial,
}: {
	classId: string;
	courseId: string;
	initial: TeachingClassRecallAssignment[];
}) {
	const isAdmin = useTeachingAdmin();
	const readOnly = useTeachingReadOnly();
	const [assignments, setAssignments] = useState(initial);
	const [query, setQuery] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const [notice, setNotice] = useState('');
	const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify(initial));

	const enabledCount = useMemo(
		() =>
			(JSON.parse(savedSnapshot) as TeachingClassRecallAssignment[]).filter(
				(item) => item.enabled && item.status === 'PUBLISHED',
			).length,
		[savedSnapshot],
	);
	const draftEnabledCount = useMemo(
		() => assignments.filter((item) => item.enabled).length,
		[assignments],
	);
	const visibleAssignments = useMemo(() => {
		const keyword = query.trim().toLowerCase();
		if (!keyword) return assignments;
		return assignments.filter((item) =>
			`${item.title} ${item.lessonLabel}`.toLowerCase().includes(keyword),
		);
	}, [assignments, query]);
	const isDirty = JSON.stringify(assignments) !== savedSnapshot;
	const leaveDialog = useTeachingLeaveGuard({ dirty: () => isDirty || busy, save });

	function toggle(deckId: string) {
		setAssignments((items) =>
			items.map((item) => (item.deckId === deckId ? { ...item, enabled: !item.enabled } : item)),
		);
	}

	function setAllEnabled(enabled: boolean) {
		setAssignments((items) => items.map((item) => ({ ...item, enabled })));
	}

	function move(deckId: string, offset: -1 | 1) {
		setAssignments((items) => {
			const index = items.findIndex((item) => item.deckId === deckId);
			const destination = index + offset;
			if (index < 0 || destination < 0 || destination >= items.length) return items;
			const next = [...items];
			const [item] = next.splice(index, 1);
			next.splice(destination, 0, item!);
			return next;
		});
	}

	async function save() {
		if (busy) return false;
		setBusy(true);
		setError('');
		setNotice('');
		try {
			const saved = await teachingApi<TeachingClassRecallAssignment[]>(
				`/api/admin/teaching/classes/${classId}/recall`,
				{
					method: 'PUT',
					body: JSON.stringify({
						assignments: assignments.map((item, displayOrder) => ({
							deckId: item.deckId,
							enabled: item.enabled,
							displayOrder,
						})),
					}),
				},
			);
			setAssignments(saved);
			setSavedSnapshot(JSON.stringify(saved));
			setNotice('Đã lưu bộ Active Recall cho lớp này.');
			return true;
		} catch (reason) {
			setError(reason instanceof Error ? reason.message : 'Không lưu được thay đổi');
			return false;
		} finally {
			setBusy(false);
		}
	}

	return (
		<section className="mc-surface space-y-4 p-5">
			{leaveDialog}
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div>
					<h2 className="flex items-center gap-2 text-base font-semibold text-ink">
						<TeachingIcon name="recall" size={20} /> Active Recall của lớp
					</h2>
					<p className="mt-1 text-sm text-ink-secondary">
						{enabledCount} bộ đã xuất bản được bật trong cấu hình đã lưu. Sinh viên xem được khi lớp
						mở chia sẻ.
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					{isAdmin ? (
						<Link
							href={routes.mySpaceTeachingCourseTab(courseId, 'recall')}
							className="teaching-icon-button min-h-10 px-3 text-xs font-semibold"
						>
							Thư viện môn
						</Link>
					) : null}
					{readOnly ? null : (
						<button
							type="button"
							onClick={() => void save()}
							disabled={busy || !isDirty}
							className="inline-flex min-h-10 items-center rounded-[var(--mc-r-sm)] bg-ink px-3.5 text-xs font-semibold text-paper disabled:opacity-50"
						>
							{busy ? 'Đang lưu…' : 'Lưu thay đổi'}
						</button>
					)}
				</div>
			</div>

			{error ? (
				<p className="mc-banner" data-tone="error">
					{error}
				</p>
			) : null}
			{notice ? (
				<p className="mc-banner" data-tone="ok">
					{notice}
				</p>
			) : null}
			{isDirty ? (
				<p role="status" className="text-xs font-semibold text-accent">
					Có thay đổi chưa lưu ({draftEnabledCount}/{assignments.length} bộ đang bật)
				</p>
			) : null}

			{assignments.length === 0 ? (
				<p className="text-sm text-ink-secondary">
					Môn này chưa có bộ thẻ.{' '}
					{isAdmin
						? 'Hãy tạo bộ Active Recall trong thư viện môn trước.'
						: 'Admin sẽ thêm thẻ cho môn.'}
				</p>
			) : (
				<>
					{assignments.length > 1 ? (
						<div className="flex flex-wrap items-center justify-between gap-2 border-y border-mc-rule py-2.5">
							{assignments.length > 3 ? (
								<label className="min-w-48 flex-1 sm:max-w-xs">
									<span className="sr-only">Tìm bộ thẻ</span>
									<input
										type="search"
										className="mc-input w-full text-xs"
										value={query}
										onChange={(event) => setQuery(event.target.value)}
										placeholder="Lọc theo tên bộ thẻ…"
									/>
								</label>
							) : (
								<span className="text-xs text-ink-secondary tabular-nums">
									Đang chọn {draftEnabledCount}/{assignments.length} bộ thẻ
								</span>
							)}
							<div className="flex items-center gap-1.5" hidden={readOnly}>
								<button
									type="button"
									disabled={busy}
									className="mc-button mc-button-secondary min-h-8 px-2.5 text-xs"
									onClick={() => setAllEnabled(true)}
								>
									Bật tất cả
								</button>
								<button
									type="button"
									disabled={busy}
									className="mc-button mc-button-ghost min-h-8 px-2.5 text-xs"
									onClick={() => setAllEnabled(false)}
								>
									Tắt tất cả
								</button>
							</div>
						</div>
					) : null}
					<ul className="divide-y divide-mc-rule">
						{visibleAssignments.map((item) => {
							const index = assignments.findIndex((row) => row.deckId === item.deckId);
							const badge = deckStatusTone(item.status);
							return (
								<li
									key={item.deckId}
									className="flex flex-wrap items-center gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-surface-hover/65"
								>
									<label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3">
										<input
											type="checkbox"
											disabled={busy || readOnly}
											checked={item.enabled}
											onChange={() => toggle(item.deckId)}
											className="size-4 accent-[var(--accent)]"
										/>
										<span className="min-w-0">
											<span className="block truncate text-sm font-semibold text-ink">
												{item.title}
											</span>
											<span className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-ink-secondary">
												{item.lessonLabel ? <span>{item.lessonLabel} ·</span> : null}
												<span className="tabular-nums">{item.cardCount} thẻ</span>
												<span
													className="teaching-status px-1.5 py-0.5 text-xs"
													data-tone={badge.tone}
												>
													{badge.label}
												</span>
											</span>
										</span>
									</label>
									<div
										className="flex items-center gap-1"
										hidden={readOnly}
										aria-label={`Sắp thứ tự ${item.title}`}
									>
										<button
											type="button"
											onClick={() => move(item.deckId, -1)}
											disabled={index === 0}
											aria-label={`Đưa ${item.title} lên`}
											className="teaching-icon-button min-h-8 min-w-8 text-xs font-semibold disabled:opacity-35"
										>
											↑
										</button>
										<button
											type="button"
											onClick={() => move(item.deckId, 1)}
											disabled={index === assignments.length - 1}
											aria-label={`Đưa ${item.title} xuống`}
											className="teaching-icon-button min-h-8 min-w-8 text-xs font-semibold disabled:opacity-35"
										>
											↓
										</button>
									</div>
									{isAdmin ? (
										<Link
											href={routes.mySpaceTeachingRecallEdit(courseId, item.deckId)}
											className="teaching-icon-button min-h-8 px-2.5 text-xs font-semibold text-accent"
										>
											Sửa bộ thẻ
										</Link>
									) : null}
								</li>
							);
						})}
					</ul>
				</>
			)}
		</section>
	);
}
