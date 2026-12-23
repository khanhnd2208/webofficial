'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import { useAdminConfirm } from '@/components/admin/useAdminConfirm';
import { McIcon } from '@/components/workspace/ui';
import {
	StudioButton,
	StudioField,
	StudioInput,
	StudioSelect,
} from '@/components/workspace/controls';
import { teachingApi, AdminApiError } from '@/components/teaching/admin/api';
import { TeachingIcon } from '../ui/TeachingIcon';
import { TeachingEmpty } from '../ui/TeachingElements';
import { TeachingArenaLauncher } from '@/components/teaching/admin/TeachingArenaLauncher';
import { TeachingAppHeader } from '@/components/teaching/admin/TeachingAppHeader';
import { TeachingClassCards } from '@/components/teaching/admin/TeachingClassCards';
import { TeachingQuickMenu } from '@/components/teaching/admin/TeachingQuickMenu';
import { RecallClosurePanel } from '@/components/teaching/admin/RecallClosurePanel';
import { Dialog, Toast } from '@/components/ui/Dialog';
import { routes } from '@/config/routes';
import type {
	ActiveRecallDeckListItem,
	ActiveRecallStatus,
	AdminRecallClosure,
} from '@/features/active-recall';
import {
	collectTermSuggestions,
	formatDependencySummary,
} from '@/features/teaching/domain/adminLifecycle';
import { compareRecallDeckTitles } from '@/features/active-recall/deckOrder';
import type { TeachingCourseListItem } from '@/features/teaching/types';
import { useTeachingAdmin } from '@/components/teaching/TeachingAccess';

function isPublishedWithCards(deck: ActiveRecallDeckListItem) {
	return deck.status === 'PUBLISHED' && deck.cardCount > 0;
}

function statusLabel(status: ActiveRecallDeckListItem['status']) {
	if (status === 'PUBLISHED') return 'Công khai';
	if (status === 'ARCHIVED') return 'Lưu trữ';
	return 'Bản nháp';
}

function mutationError(reason: unknown, fallback: string) {
	if (reason instanceof AdminApiError) {
		const summary = reason.details
			? formatDependencySummary(reason.details as Record<string, number>)
			: '';
		return summary ? `${reason.message}: ${summary}` : reason.message;
	}
	return reason instanceof Error ? reason.message : fallback;
}

export function TeachingCourseWorkspace({
	course,
	decks,
	tab,
	closure,
	teacherNames,
}: {
	course: TeachingCourseListItem;
	decks: ActiveRecallDeckListItem[];
	tab: 'classes' | 'recall';
	closure: AdminRecallClosure;
	teacherNames?: Record<string, string>;
}) {
	const router = useRouter();
	const isAdmin = useTeachingAdmin();
	const { confirm, dialog } = useAdminConfirm();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const [copied, setCopied] = useState('');
	const [deckQuery, setDeckQuery] = useState('');
	const [deckStatusFilter, setDeckStatusFilter] = useState<'ALL' | ActiveRecallStatus>('ALL');
	const [editDeck, setEditDeck] = useState<ActiveRecallDeckListItem | null>(null);
	const [draft, setDraft] = useState({
		title: '',
		lessonLabel: '',
		status: 'DRAFT' as ActiveRecallStatus,
	});
	const archived = course.status === 'ARCHIVED';
	const hasShareableDecks = !archived && decks.some(isPublishedWithCards);
	const publicRecallPath = routes.publicCourseRecall(course.id);
	const sortedDecks = useMemo(
		() => [...decks].sort((left, right) => compareRecallDeckTitles(left.title, right.title)),
		[decks],
	);
	const filteredDecks = useMemo(() => {
		const keyword = deckQuery.trim().toLowerCase();
		return sortedDecks.filter((deck) => {
			const matchesStatus = deckStatusFilter === 'ALL' || deck.status === deckStatusFilter;
			const matchesQuery = !keyword || deck.title.toLowerCase().includes(keyword);
			return matchesStatus && matchesQuery;
		});
	}, [sortedDecks, deckQuery, deckStatusFilter]);
	const deckCounts = useMemo(
		() => ({
			ALL: sortedDecks.length,
			PUBLISHED: sortedDecks.filter((deck) => deck.status === 'PUBLISHED').length,
			DRAFT: sortedDecks.filter((deck) => deck.status === 'DRAFT').length,
			ARCHIVED: sortedDecks.filter((deck) => deck.status === 'ARCHIVED').length,
		}),
		[sortedDecks],
	);
	const termSuggestions = useMemo(
		() => collectTermSuggestions(course.classes.map((item) => item.term)),
		[course.classes],
	);

	async function copyRecallLink(path: string, message: string) {
		const url = new URL(path, window.location.origin).href;
		try {
			await navigator.clipboard.writeText(url);
			setCopied(message);
		} catch {
			window.prompt('Sao chép link Active Recall', url);
		}
	}

	async function run(action: () => Promise<void>) {
		setBusy(true);
		setError('');
		try {
			await action();
			router.refresh();
		} catch (reason) {
			setError(mutationError(reason, 'Không thực hiện được thao tác'));
		} finally {
			setBusy(false);
		}
	}

	function openEdit(deck: ActiveRecallDeckListItem) {
		setEditDeck(deck);
		setDraft({ title: deck.title, lessonLabel: deck.lessonLabel, status: deck.status });
	}

	async function saveDeck() {
		if (!editDeck) return;
		await run(async () => {
			await teachingApi(`/api/admin/teaching/courses/${course.id}/recall/${editDeck.id}`, {
				method: 'PATCH',
				body: JSON.stringify({ ...draft, expectedUpdatedAt: editDeck.updatedAt }),
			});
			setEditDeck(null);
		});
	}

	async function setDeckStatus(deck: ActiveRecallDeckListItem, status: ActiveRecallStatus) {
		const ok = await confirm({
			title: status === 'ARCHIVED' ? 'Lưu trữ bộ thẻ' : 'Khôi phục bộ thẻ',
			description:
				status === 'ARCHIVED'
					? 'Học viên sẽ không còn thấy bộ thẻ này.'
					: 'Khôi phục bộ thẻ về bản nháp để tiếp tục sửa.',
			confirmLabel: status === 'ARCHIVED' ? 'Lưu trữ' : 'Khôi phục',
			tone: status === 'ARCHIVED' ? 'danger' : 'default',
		});
		if (!ok) return;
		await run(async () => {
			await teachingApi(`/api/admin/teaching/courses/${course.id}/recall/${deck.id}`, {
				method: 'PATCH',
				body: JSON.stringify({ status, expectedUpdatedAt: deck.updatedAt }),
			});
		});
	}

	async function deleteDeck(deck: ActiveRecallDeckListItem) {
		const ok = await confirm({
			title: 'Xóa bộ thẻ',
			description: `Xóa vĩnh viễn “${deck.title}” cùng ${deck.cardCount} thẻ và gỡ bộ thẻ khỏi ${deck.classLinkCount} lớp? Thao tác này không thể hoàn tác.`,
			confirmLabel: 'Xóa vĩnh viễn',
			tone: 'danger',
			confirmDelaySeconds: 3,
		});
		if (!ok) return;
		await run(async () => {
			await teachingApi(`/api/admin/teaching/courses/${course.id}/recall/${deck.id}`, {
				method: 'DELETE',
			});
		});
	}

	return (
		<div className="py-6 sm:py-8">
			<TeachingAppHeader
				backHref={routes.mySpaceTeaching}
				backLabel="Các môn"
				eyebrow={`Teaching · ${course.courseCode}`}
				title={course.courseName}
				description={`${course.activeClassCount} lớp · ${course.deckCount} bộ Active Recall${course.endedAt ? ' · Đã kết thúc' : ''}`}
				actions={
					archived ? null : (
						<div className="flex items-center gap-2">
							{course.activeClassCount > 0 ? <TeachingArenaLauncher courseId={course.id} /> : null}
							{!isAdmin ? null : tab === 'recall' ? (
								<Link
									href={routes.mySpaceTeachingRecallNew(course.id)}
									className="teaching-primary-action"
								>
									Tạo bộ thẻ
								</Link>
							) : (
								<Link
									href={routes.mySpaceTeachingCourseNewClass(course.id)}
									className="teaching-primary-action"
								>
									Tạo lớp
								</Link>
							)}
						</div>
					)
				}
				tabs={
					isAdmin ? (
						<nav
							aria-label="Khu vực môn học"
							className="mc-tabbar teaching-core-tabs overflow-x-auto"
						>
							<Link
								href={routes.mySpaceTeachingCourseTab(course.id, 'classes')}
								aria-current={tab === 'classes' ? 'page' : undefined}
								data-active={tab === 'classes'}
							>
								<TeachingIcon name="class" size={18} /> Lớp theo kỳ
							</Link>
							<Link
								href={routes.mySpaceTeachingCourseTab(course.id, 'recall')}
								aria-current={tab === 'recall' ? 'page' : undefined}
								data-active={tab === 'recall'}
							>
								<TeachingIcon name="recall" size={18} /> Active Recall
							</Link>
							<Link href={routes.mySpaceTeachingCaseStudy(course.id)}>
								<McIcon name="assignment" size={16} />
								<span>Case Study</span>
							</Link>
							<Link href={routes.mySpaceTeachingLetters(course.id)}>
								<McIcon name="mail" size={16} />
								<span>Thư</span>
							</Link>
							<Link
								href={`${routes.mySpaceTeachingRecallAnalytics}?course=${encodeURIComponent(course.id)}`}
							>
								<McIcon name="bar_chart" size={16} />
								<span>Thống kê Active Recall</span>
								<McIcon name="open_in_new" size={13} className="opacity-55" />
							</Link>
						</nav>
					) : undefined
				}
			/>

			<div className="mt-6">
				{error ? (
					<p role="alert" className="mb-4 text-sm font-semibold text-error">
						{error}
					</p>
				) : null}
				{tab === 'classes' ? (
					<TeachingClassCards
						classes={course.classes}
						newClassHref={routes.mySpaceTeachingCourseNewClass(course.id)}
						termSuggestions={termSuggestions}
						teacherNames={teacherNames}
					/>
				) : null}
				{tab === 'recall' ? (
					<section className="space-y-4" aria-label="Các bộ Active Recall">
						<div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--mc-r)] border border-border bg-surface px-4 py-3">
							<div>
								<h2 className="font-semibold text-ink">Trang ôn tập cho sinh viên</h2>
								<p className="mt-1 text-sm text-ink-secondary">
									{hasShareableDecks
										? 'Sinh viên mở link để xem các bộ thẻ đã công khai của môn này.'
										: 'Link khả dụng khi môn đang hoạt động và có ít nhất một bộ thẻ công khai.'}
								</p>
							</div>
							{hasShareableDecks ? (
								<div className="flex flex-wrap items-center gap-2">
									<Link
										href={publicRecallPath}
										target="_blank"
										rel="noopener"
										className="inline-flex min-h-11 items-center rounded-[var(--mc-r-sm)] px-3 text-sm font-semibold text-accent hover:underline"
									>
										Mở trang ôn tập
									</Link>
									<StudioButton
										variant="secondary"
										onClick={() =>
											void copyRecallLink(publicRecallPath, 'Đã sao chép link ôn tập của môn.')
										}
									>
										Sao chép link môn
									</StudioButton>
								</div>
							) : null}
						</div>
						<RecallClosurePanel courseId={course.id} initial={closure} />
						{sortedDecks.length > 0 ? (
							<div className="flex flex-wrap items-center justify-between gap-2">
								<label className="min-w-0 flex-1 sm:max-w-xs">
									<span className="sr-only">Tìm bộ thẻ</span>
									<input
										type="search"
										value={deckQuery}
										onChange={(event) => setDeckQuery(event.target.value)}
										placeholder="Tìm bộ thẻ theo tiêu đề…"
										className="mc-input w-full text-xs"
									/>
								</label>
								<div
									className="teaching-segmented overflow-x-auto"
									role="group"
									aria-label="Lọc trạng thái bộ thẻ"
								>
									{(
										[
											['ALL', 'Tất cả'],
											['PUBLISHED', 'Công khai'],
											['DRAFT', 'Bản nháp'],
											['ARCHIVED', 'Lưu trữ'],
										] as const
									).map(([id, label]) => (
										<button
											key={id}
											type="button"
											className="mc-button shrink-0"
											data-active={deckStatusFilter === id}
											aria-pressed={deckStatusFilter === id}
											onClick={() => setDeckStatusFilter(id)}
										>
											{label} {deckCounts[id]}
										</button>
									))}
								</div>
							</div>
						) : null}
						<div className="mc-surface overflow-hidden">
							{filteredDecks.length ? (
								filteredDecks.map((deck) => (
									<div
										key={deck.id}
										className="flex items-center gap-2 border-b border-border/70 transition-colors last:border-b-0 hover:bg-surface-hover/65"
									>
										<Link
											href={routes.mySpaceTeachingRecallEdit(course.id, deck.id)}
											className="min-w-0 flex-1 px-4 py-3.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
										>
											<p className="truncate text-sm font-semibold text-ink">{deck.title}</p>
											<p className="mt-1 text-xs text-ink-secondary tabular-nums">
												{deck.cardCount} thẻ · {statusLabel(deck.status)}
											</p>
										</Link>
										<div className="flex shrink-0 items-center gap-1 pr-2">
											{!archived && isPublishedWithCards(deck) ? (
												<button
													type="button"
													className="teaching-icon-button min-h-9 min-w-9 sm:min-h-8 sm:min-w-8"
													aria-label={`Sao chép nhanh link ${deck.title}`}
													title="Sao chép link bộ thẻ"
													onClick={() =>
														void copyRecallLink(
															routes.publicCourseRecallDeck(course.id, deck.slug),
															'Đã sao chép link bộ thẻ.',
														)
													}
												>
													<McIcon name="link" size={15} />
												</button>
											) : null}
											<TeachingQuickMenu
												label={`Thao tác bộ thẻ ${deck.title}`}
												disabled={busy}
												items={[
													{ id: 'edit', label: 'Sửa nhanh', onSelect: () => openEdit(deck) },
													...(!archived && isPublishedWithCards(deck)
														? [
																{
																	id: 'copy-link',
																	label: 'Sao chép link bộ thẻ',
																	onSelect: () =>
																		void copyRecallLink(
																			routes.publicCourseRecallDeck(course.id, deck.slug),
																			'Đã sao chép link bộ thẻ.',
																		),
																},
															]
														: []),
													deck.status === 'ARCHIVED'
														? {
																id: 'restore',
																label: 'Khôi phục',
																onSelect: () => void setDeckStatus(deck, 'DRAFT'),
															}
														: {
																id: 'archive',
																label: 'Lưu trữ',
																onSelect: () => void setDeckStatus(deck, 'ARCHIVED'),
															},
													{
														id: 'delete',
														label: 'Xóa vĩnh viễn',
														tone: 'danger',
														onSelect: () => void deleteDeck(deck),
													},
												]}
											/>
										</div>
									</div>
								))
							) : sortedDecks.length ? (
								<TeachingEmpty
									icon="recall"
									title="Không có bộ thẻ phù hợp"
									description="Thử từ khóa khác hoặc đổi bộ lọc trạng thái."
								/>
							) : (
								<TeachingEmpty
									icon="recall"
									title="Chưa có bộ thẻ"
									description="Tạo bộ Active Recall đầu tiên cho môn này."
								/>
							)}
						</div>
					</section>
				) : null}
			</div>

			<Toast message={copied} visible={Boolean(copied)} onDismiss={() => setCopied('')} />
			<Dialog
				open={Boolean(editDeck)}
				onClose={() => {
					if (!busy) setEditDeck(null);
				}}
				title="Sửa bộ thẻ"
			>
				<form
					className="grid gap-4"
					onSubmit={(event) => {
						event.preventDefault();
						void saveDeck();
					}}
				>
					{error ? (
						<p
							role="alert"
							tabIndex={-1}
							ref={(node) => {
								node?.focus();
							}}
							className="rounded-[var(--mc-r-sm)] bg-error/10 px-3 py-2 text-sm font-semibold text-error"
						>
							{error}
						</p>
					) : null}
					<StudioField label="Tên bộ">
						<StudioInput
							required
							value={draft.title}
							onChange={(event) =>
								setDraft((current) => ({ ...current, title: event.target.value }))
							}
						/>
					</StudioField>
					<StudioField label="Nhãn bài">
						<StudioInput
							value={draft.lessonLabel}
							onChange={(event) =>
								setDraft((current) => ({ ...current, lessonLabel: event.target.value }))
							}
						/>
					</StudioField>
					<StudioField label="Trạng thái">
						<StudioSelect
							value={draft.status}
							onChange={(event) =>
								setDraft((current) => ({
									...current,
									status: event.target.value as ActiveRecallStatus,
								}))
							}
						>
							<option value="DRAFT">Bản nháp</option>
							<option value="PUBLISHED">Công khai</option>
							<option value="ARCHIVED">Lưu trữ</option>
						</StudioSelect>
					</StudioField>
					<div className="flex justify-end gap-2">
						<StudioButton variant="quiet" onClick={() => setEditDeck(null)} disabled={busy}>
							Huỷ
						</StudioButton>
						<StudioButton type="submit" disabled={busy || !draft.title.trim()}>
							{busy ? 'Đang lưu…' : 'Lưu'}
						</StudioButton>
					</div>
				</form>
			</Dialog>
			{dialog}
		</div>
	);
}
