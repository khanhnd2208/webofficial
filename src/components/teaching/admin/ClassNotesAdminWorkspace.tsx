'use client';

import { TeachingIcon } from '../ui/TeachingIcon';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
	DndContext,
	KeyboardSensor,
	PointerSensor,
	closestCenter,
	useSensor,
	useSensors,
	type DragEndEvent,
} from '@dnd-kit/core';
import {
	arrayMove,
	SortableContext,
	verticalListSortingStrategy,
	useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import { useAdminConfirm } from '@/components/admin/useAdminConfirm';
import { McIcon } from '@/components/myclass/ui';
import type { TeachingClassNoteRecord } from '@/features/teaching/types';
import { teachingApi } from './api';
import { useTeachingLeaveGuard } from './useTeachingLeaveGuard';
import { uploadMyClassImage } from '@/components/myclass/admin/uploadImage';

const TiptapEditor = dynamic(() => import('@/components/forms/TiptapEditor'), { ssr: false });

function noteStatusBadge(status: TeachingClassNoteRecord['status']) {
	if (status === 'PUBLISHED') return { label: 'Đã xuất bản', tone: 'ok' as const };
	if (status === 'MODIFIED') return { label: 'Có thay đổi', tone: 'warning' as const };
	return { label: 'Nháp', tone: 'muted' as const };
}

function SortableNote({
	note,
	selected,
	onSelect,
}: {
	note: TeachingClassNoteRecord;
	selected: boolean;
	onSelect: () => void;
}) {
	const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
		id: note.id,
	});
	const badge = noteStatusBadge(note.status);
	return (
		<button
			ref={setNodeRef}
			type="button"
			style={{ transform: CSS.Transform.toString(transform), transition }}
			className={`group flex w-full items-start gap-2 rounded-[var(--mc-r-sm)] border px-2.5 py-2 text-left transition ${selected ? 'border-accent bg-accent-subtle' : 'border-transparent hover:border-mc-rule hover:bg-paper'} ${isDragging ? 'z-10 opacity-70 shadow-lg' : ''}`}
			onClick={onSelect}
			{...attributes}
			{...listeners}
		>
			<McIcon
				name="drag_indicator"
				size={14}
				className="mt-0.5 shrink-0 text-ink-tertiary opacity-50 group-hover:opacity-100"
			/>
			<span className="min-w-0 flex-1">
				<span className="block truncate text-sm font-semibold text-ink">
					{note.draftTitle || 'Chưa đặt tiêu đề'}
				</span>
				<span className="mt-1 flex items-center justify-between gap-2 text-xs">
					<span className="teaching-status px-1.5 py-0.5 text-xs" data-tone={badge.tone}>
						{badge.label}
					</span>
					<span className="text-ink-tertiary tabular-nums">
						{new Date(note.updatedAt).toLocaleDateString('vi-VN')}
					</span>
				</span>
			</span>
		</button>
	);
}

export function ClassNotesAdminWorkspace({
	classId,
	initial,
}: {
	classId: string;
	initial: TeachingClassNoteRecord[];
}) {
	const [notes, setNotes] = useState(initial);
	const [sidebarQuery, setSidebarQuery] = useState('');
	const [selectedId, setSelectedId] = useState<string | null>(initial[0]?.id ?? null);
	const [title, setTitle] = useState(initial[0]?.draftTitle ?? '');
	const [html, setHtml] = useState(initial[0]?.draftHtml ?? '');
	const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('saved');
	const [busy, setBusy] = useState(false);
	const { confirm, dialog } = useAdminConfirm();
	const latestDraft = useRef({
		title: initial[0]?.draftTitle ?? '',
		html: initial[0]?.draftHtml ?? '',
	});
	const dirtyRef = useRef(false);
	const pendingPersist = useRef<Promise<unknown> | null>(null);
	const skipAutosaveForId = useRef<string | null>(initial[0]?.id ?? null);
	const autosaveTimer = useRef<number | null>(null);
	const sensors = useSensors(
		useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
		useSensor(KeyboardSensor),
	);
	const selected = useMemo(
		() => notes.find((note) => note.id === selectedId) ?? null,
		[notes, selectedId],
	);
	const filteredNotes = useMemo(() => {
		const keyword = sidebarQuery.trim().toLowerCase();
		if (!keyword) return notes;
		return notes.filter((note) => (note.draftTitle || '').toLowerCase().includes(keyword));
	}, [notes, sidebarQuery]);

	const clearPendingAutosave = useCallback(() => {
		if (autosaveTimer.current !== null) {
			window.clearTimeout(autosaveTimer.current);
			autosaveTimer.current = null;
		}
	}, []);

	const persist = useCallback(
		async (noteId: string, nextTitle: string, nextHtml: string) => {
			setSaveState('saving');
			try {
				const updated = await teachingApi<TeachingClassNoteRecord>(
					`/api/admin/teaching/classes/${classId}/notes/${noteId}`,
					{
						method: 'PATCH',
						body: JSON.stringify({ title: nextTitle, html: nextHtml }),
					},
				);
				setNotes((current) => current.map((note) => (note.id === updated.id ? updated : note)));
				const savedLatest =
					selectedId === noteId &&
					latestDraft.current.title === nextTitle &&
					latestDraft.current.html === nextHtml;
				setSaveState(savedLatest ? 'saved' : 'idle');
				if (savedLatest) dirtyRef.current = false;
				return updated;
			} catch {
				setSaveState('error');
				throw new Error('Không lưu được note');
			}
		},
		[classId, selectedId],
	);

	const trackPersist = useCallback(
		(noteId: string, nextTitle: string, nextHtml: string) => {
			const previous = pendingPersist.current;
			const request = previous
				? previous.catch(() => undefined).then(() => persist(noteId, nextTitle, nextHtml))
				: persist(noteId, nextTitle, nextHtml);
			const tracked = request.finally(() => {
				if (pendingPersist.current === tracked) pendingPersist.current = null;
			});
			tracked.catch(() => undefined);
			pendingPersist.current = tracked;
			return request;
		},
		[persist],
	);

	useEffect(() => {
		if (!selectedId) return;
		if (skipAutosaveForId.current === selectedId) {
			skipAutosaveForId.current = null;
			return;
		}
		autosaveTimer.current = window.setTimeout(() => {
			autosaveTimer.current = null;
			void trackPersist(selectedId, latestDraft.current.title, latestDraft.current.html).catch(
				() => undefined,
			);
		}, 700);
		return clearPendingAutosave;
	}, [clearPendingAutosave, html, selectedId, title, trackPersist]);

	async function flushDraft() {
		clearPendingAutosave();
		try {
			if (pendingPersist.current) await pendingPersist.current;
			while (selectedId && dirtyRef.current) {
				await trackPersist(selectedId, latestDraft.current.title, latestDraft.current.html);
			}
			return true;
		} catch {
			return false;
		}
	}
	const leaveDialog = useTeachingLeaveGuard({
		dirty: () => dirtyRef.current || Boolean(pendingPersist.current),
		save: flushDraft,
		autoSave: true,
	});

	async function selectNote(note: TeachingClassNoteRecord) {
		if (note.id === selectedId) return;
		clearPendingAutosave();
		if (!(await flushDraft())) return;
		skipAutosaveForId.current = note.id;
		setSelectedId(note.id);
		setTitle(note.draftTitle);
		setHtml(note.draftHtml);
		latestDraft.current = { title: note.draftTitle, html: note.draftHtml };
		dirtyRef.current = false;
		setSaveState('saved');
	}

	async function addNote() {
		setBusy(true);
		try {
			const created = await teachingApi<TeachingClassNoteRecord>(
				`/api/admin/teaching/classes/${classId}/notes`,
				{
					method: 'POST',
					body: JSON.stringify({ title: 'Mục mới', html: '' }),
				},
			);
			setNotes((current) => [...current, created]);
			await selectNote(created);
		} catch {
			setSaveState('error');
		} finally {
			setBusy(false);
		}
	}

	async function deleteNote() {
		if (
			!selected ||
			!(await confirm({
				title: 'Xóa mục',
				description: `Xóa “${selected.draftTitle}”?`,
				confirmLabel: 'Xóa',
			}))
		)
			return;
		setBusy(true);
		try {
			clearPendingAutosave();
			if (pendingPersist.current) await pendingPersist.current.catch(() => undefined);
			await teachingApi<{ id: string }>(
				`/api/admin/teaching/classes/${classId}/notes/${selected.id}`,
				{ method: 'DELETE' },
			);
			const remaining = notes.filter((note) => note.id !== selected.id);
			dirtyRef.current = false;
			setNotes(remaining);
			const next = remaining[0];
			if (next) void selectNote(next);
			else {
				setSelectedId(null);
				setTitle('');
				setHtml('');
			}
		} catch {
			setSaveState('error');
		} finally {
			setBusy(false);
		}
	}

	async function publish() {
		if (!selected) return;
		setBusy(true);
		try {
			clearPendingAutosave();
			if (pendingPersist.current) await pendingPersist.current;
			await trackPersist(selected.id, latestDraft.current.title, latestDraft.current.html);
			const updated = await teachingApi<TeachingClassNoteRecord>(
				`/api/admin/teaching/classes/${classId}/notes/${selected.id}/publish`,
				{ method: 'POST' },
			);
			setNotes((current) => current.map((note) => (note.id === updated.id ? updated : note)));
		} catch {
			setSaveState('error');
		} finally {
			setBusy(false);
		}
	}

	async function unpublish() {
		if (
			!selected ||
			!(await confirm({
				title: 'Gỡ xuất bản',
				description: 'Gỡ mục này khỏi trang sinh viên?',
				confirmLabel: 'Gỡ',
			}))
		)
			return;
		setBusy(true);
		try {
			const updated = await teachingApi<TeachingClassNoteRecord>(
				`/api/admin/teaching/classes/${classId}/notes/${selected.id}/unpublish`,
				{ method: 'POST' },
			);
			setNotes((current) => current.map((note) => (note.id === updated.id ? updated : note)));
			setSaveState('saved');
		} catch {
			setSaveState('error');
		} finally {
			setBusy(false);
		}
	}

	async function reorder(event: DragEndEvent) {
		if (!event.over || event.active.id === event.over.id) return;
		const oldIndex = notes.findIndex((note) => note.id === event.active.id);
		const newIndex = notes.findIndex((note) => note.id === event.over?.id);
		const next = arrayMove(notes, oldIndex, newIndex);
		setNotes(next.map((note, index) => ({ ...note, displayOrder: index })));
		try {
			await teachingApi(`/api/admin/teaching/classes/${classId}/notes`, {
				method: 'PUT',
				body: JSON.stringify({ ids: next.map((note) => note.id) }),
			});
		} catch {
			setNotes(notes);
			setSaveState('error');
		}
	}

	return (
		<>
			<section className="mc-surface overflow-hidden" aria-label="Quản lý ghi chú lớp">
				<div className="grid min-h-[min(70vh,720px)] md:min-h-[calc(100svh-14.5rem)] md:grid-cols-[276px_minmax(0,1fr)]">
					<aside className="flex flex-col border-b border-mc-rule bg-surface-sunken/40 p-3 md:border-b-0 md:border-r">
						<div className="mb-3 flex items-center justify-between gap-2">
							<div>
								<p className="mc-eyebrow">Notebook</p>
								<h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
									<TeachingIcon name="notes" size={18} /> Ghi chú lớp ({notes.length})
								</h2>
							</div>
							<button
								type="button"
								className="mc-button mc-button-primary min-h-9 px-3 py-1.5 text-xs"
								onClick={() => void addNote()}
								disabled={busy}
							>
								+ Thêm
							</button>
						</div>
						{notes.length > 3 ? (
							<label className="mb-2.5 block">
								<span className="sr-only">Tìm ghi chú</span>
								<input
									type="search"
									value={sidebarQuery}
									onChange={(event) => setSidebarQuery(event.target.value)}
									placeholder="Lọc nhanh mục…"
									className="mc-input w-full text-xs"
								/>
							</label>
						) : null}
						{notes.length ? (
							<DndContext
								sensors={sensors}
								collisionDetection={closestCenter}
								onDragEnd={(event) => void reorder(event)}
							>
								<SortableContext
									items={filteredNotes.map((note) => note.id)}
									strategy={verticalListSortingStrategy}
								>
									<div className="space-y-1 overflow-y-auto">
										{filteredNotes.map((note) => (
											<SortableNote
												key={note.id}
												note={note}
												selected={note.id === selectedId}
												onSelect={() => selectNote(note)}
											/>
										))}
										{filteredNotes.length === 0 ? (
											<p className="px-2 py-4 text-xs text-ink-secondary">Không có mục phù hợp.</p>
										) : null}
									</div>
								</SortableContext>
							</DndContext>
						) : (
							<p className="px-2 py-6 text-xs leading-5 text-ink-secondary">
								Tạo mục đầu tiên để bắt đầu notebook. Kéo thả để sắp xếp thứ tự hiển thị cho sinh
								viên.
							</p>
						)}
					</aside>
					<div className="min-w-0 bg-paper p-4 sm:p-6">
						{selected ? (
							<div className="flex h-full min-h-[520px] flex-col">
								<div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-mc-rule pb-3">
									<div className="flex items-center gap-2 text-xs text-ink-secondary">
										<span>
											{saveState === 'saving'
												? 'Đang lưu…'
												: saveState === 'error'
													? 'Lưu lỗi'
													: saveState === 'idle'
														? 'Chưa lưu'
														: 'Đã lưu'}
										</span>
										{saveState === 'error' ? (
											<button
												type="button"
												className="mc-button min-h-11"
												onClick={() => void flushDraft()}
											>
												Thử lại
											</button>
										) : null}
										{selected.status === 'MODIFIED' ? (
											<span className="mc-chip">Có thay đổi chưa xuất bản</span>
										) : null}
										{selected.publishedAt ? (
											<span className="text-xs text-ink-secondary">
												Xuất bản {new Date(selected.publishedAt).toLocaleDateString('vi-VN')}
											</span>
										) : null}
									</div>
									<div className="flex flex-wrap gap-2">
										{selected.publishedAt ? (
											<button
												type="button"
												className="mc-button mc-button-secondary px-3 py-2 text-xs"
												onClick={() => void unpublish()}
												disabled={busy}
											>
												Gỡ xuất bản
											</button>
										) : null}
										<button
											type="button"
											className="mc-button mc-button-primary px-3 py-2 text-xs"
											onClick={() => void publish()}
											disabled={busy || !title.trim() || !html.trim()}
										>
											Xuất bản
										</button>
										<button
											type="button"
											className="mc-button px-3 py-2 text-xs text-error"
											onClick={() => void deleteNote()}
											disabled={busy}
										>
											Xóa
										</button>
									</div>
								</div>
								<input
									value={title}
									onChange={(event) => {
										const value = event.target.value;
										setTitle(value);
										latestDraft.current.title = value;
										dirtyRef.current = true;
										setSaveState('idle');
									}}
									maxLength={160}
									placeholder="Tiêu đề tuần / topic / phần"
									className="mb-3 w-full border-0 bg-transparent px-1 text-2xl font-semibold tracking-tight text-ink outline-none placeholder:text-ink-secondary/50"
								/>
								<div className="min-h-0 flex-1 overflow-hidden rounded-[var(--mc-r-sm)] border border-mc-rule">
									<TiptapEditor
										content={html}
										onChange={(value) => {
											setHtml(value);
											latestDraft.current.html = value;
											dirtyRef.current = true;
											setSaveState('idle');
										}}
										onImageUpload={uploadMyClassImage}
										onImageUploadError={() => setSaveState('error')}
										placeholder="Bắt đầu viết nội dung note…"
									/>
								</div>
							</div>
						) : (
							<div className="flex min-h-[520px] items-center justify-center text-center text-sm text-ink-secondary">
								<p>Chọn hoặc thêm một mục trong notebook.</p>
							</div>
						)}
					</div>
				</div>
			</section>
			{dialog}
			{leaveDialog}
		</>
	);
}
