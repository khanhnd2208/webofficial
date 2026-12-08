'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { AdminDrawer } from '@/components/admin/AdminDrawer';
import { AdminEmptyState, AdminErrorState } from '@/components/admin/AdminPageHeader';
import pageStyles from '@/components/admin/AdminPages.module.css';
import { AdminBadge, AdminButton, AdminCard } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { useAdminConfirm } from '@/components/admin/useAdminConfirm';
import type { McqQuestionDTO } from '@/features/myspace-tests';
import { adminFetch } from '@/lib/admin/client';

export default function QuestionsClient({
	initialItems,
	subjects,
	topicsBySubjectId,
	initialSubjectId,
	initialTopic,
	initialQ,
}: {
	initialItems: McqQuestionDTO[];
	subjects: Array<{ id: string; name: string }>;
	topicsBySubjectId: Record<string, string[]>;
	initialSubjectId: string;
	initialTopic: string;
	initialQ: string;
}) {
	const router = useRouter();
	const { confirm, dialog } = useAdminConfirm();
	const [subjectId, setSubjectId] = useState(initialSubjectId);
	const [topic, setTopic] = useState(initialTopic);
	const [q, setQ] = useState(initialQ);
	const [busyId, setBusyId] = useState<string | null>(null);
	const [editing, setEditing] = useState<McqQuestionDTO | null>(null);
	const [editStem, setEditStem] = useState('');
	const [editTopic, setEditTopic] = useState('');
	const [error, setError] = useState<string | null>(null);

	const topics = subjectId ? (topicsBySubjectId[subjectId] ?? []) : [];

	function applyFilters(e: React.FormEvent) {
		e.preventDefault();
		const params = new URLSearchParams();
		if (subjectId) params.set('subjectId', subjectId);
		if (topic) params.set('topic', topic);
		if (q.trim()) params.set('q', q.trim());
		router.push(`/admin/myspace-tests/questions?${params.toString()}`);
	}

	async function toggleActive(item: McqQuestionDTO) {
		setBusyId(item.id);
		setError(null);
		try {
			await adminFetch(`/api/admin/myspace-questions/${item.id}`, {
				method: 'PATCH',
				body: JSON.stringify({ isActive: !item.isActive }),
			});
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không cập nhật được');
		} finally {
			setBusyId(null);
		}
	}

	function openEdit(item: McqQuestionDTO) {
		setEditing(item);
		setEditStem(item.stem);
		setEditTopic(item.topic);
		setError(null);
	}

	async function saveEdit() {
		if (!editing) return;
		setBusyId(editing.id);
		setError(null);
		try {
			await adminFetch(`/api/admin/myspace-questions/${editing.id}`, {
				method: 'PATCH',
				body: JSON.stringify({ stem: editStem, topic: editTopic }),
			});
			setEditing(null);
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không lưu được');
		} finally {
			setBusyId(null);
		}
	}

	async function onDelete(item: McqQuestionDTO) {
		const ok = await confirm({
			title: 'Xóa câu hỏi',
			description: 'Xóa câu hỏi này?',
			confirmLabel: 'Xóa',
		});
		if (!ok) return;
		setBusyId(item.id);
		setError(null);
		try {
			await adminFetch(`/api/admin/myspace-questions/${item.id}`, {
				method: 'DELETE',
			});
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không xóa được');
		} finally {
			setBusyId(null);
		}
	}

	return (
		<>
			<div className={styles.stack}>
				{error ? <AdminErrorState title="Không cập nhật được câu hỏi" description={error} /> : null}

				<form onSubmit={applyFilters} className={styles.toolbar}>
					<label className={styles.field}>
						Môn học
						<select
							value={subjectId}
							onChange={(e) => {
								setSubjectId(e.target.value);
								setTopic('');
							}}
							className={styles.control}
						>
							<option value="">Tất cả môn</option>
							{subjects.map((s) => (
								<option key={s.id} value={s.id}>
									{s.name}
								</option>
							))}
						</select>
					</label>
					<label className={styles.field}>
						Chủ đề (Topic)
						<select
							value={topic}
							onChange={(e) => setTopic(e.target.value)}
							disabled={!subjectId}
							className={styles.control}
						>
							<option value="">Tất cả chủ đề</option>
							{topics.map((t) => (
								<option key={t} value={t}>
									{t}
								</option>
							))}
						</select>
					</label>
					<label className={styles.field}>
						Tìm kiếm
						<input
							value={q}
							onChange={(e) => setQ(e.target.value)}
							placeholder="Nội dung câu hỏi / chủ đề…"
							className={styles.control}
						/>
					</label>
					<AdminButton type="submit" icon="filter" size="sm">
						Lọc
					</AdminButton>
				</form>

				<AdminCard title="Danh sách câu hỏi" count={initialItems.length}>
					{initialItems.length === 0 ? (
						<div className="p-6">
							<AdminEmptyState
								icon="search"
								title="Không có câu hỏi khớp bộ lọc"
								description="Thử đổi môn, chủ đề hoặc từ khóa."
							/>
						</div>
					) : (
						<ul className={styles.cardRows}>
							{initialItems.map((item) => (
								<li
									key={item.id}
									className="flex flex-wrap items-start justify-between gap-3 px-4 py-3"
								>
									<div className="min-w-0 flex-1">
										<p className="text-sm font-medium text-foreground">{item.stem}</p>
										<div className="mt-1.5 flex flex-wrap items-center gap-1.5">
											<span className={pageStyles.topicTag}>{item.subjectName ?? '—'}</span>
											{item.topic ? (
												<span className={pageStyles.topicTag}>{item.topic}</span>
											) : null}
											<span className={`${styles.meta} tabular-nums`}>
												Độ khó {item.difficulty} · Đáp án {item.correctOption}
												{item.classification ? ` · ${item.classification}` : ''}
											</span>
											{!item.isActive ? <AdminBadge tone="warning">Đang ẩn</AdminBadge> : null}
										</div>
									</div>
									<div className="flex shrink-0 flex-wrap gap-1.5">
										<AdminButton
											type="button"
											tone="secondary"
											size="sm"
											disabled={busyId === item.id}
											onClick={() => openEdit(item)}
										>
											Sửa
										</AdminButton>
										<AdminButton
											type="button"
											tone="quiet"
											size="sm"
											disabled={busyId === item.id}
											onClick={() => toggleActive(item)}
										>
											{item.isActive ? 'Ẩn' : 'Hiện'}
										</AdminButton>
										<AdminButton
											type="button"
											tone="danger"
											size="sm"
											disabled={busyId === item.id}
											onClick={() => void onDelete(item)}
										>
											Xóa
										</AdminButton>
									</div>
								</li>
							))}
						</ul>
					)}
				</AdminCard>
			</div>

			<AdminDrawer
				open={Boolean(editing)}
				size="sm"
				title="Sửa câu hỏi"
				subtitle={editing?.subjectName ?? undefined}
				onClose={() => setEditing(null)}
				footer={
					<>
						<AdminButton type="button" tone="secondary" size="sm" onClick={() => setEditing(null)}>
							Hủy
						</AdminButton>
						<AdminButton
							type="button"
							size="sm"
							pending={Boolean(editing && busyId === editing.id)}
							onClick={() => void saveEdit()}
						>
							Lưu thay đổi
						</AdminButton>
					</>
				}
			>
				<label className={styles.field}>
					Chủ đề (Topic)
					<input
						value={editTopic}
						onChange={(e) => setEditTopic(e.target.value)}
						className={styles.control}
					/>
				</label>
				<label className={styles.field}>
					Nội dung câu hỏi (Stem)
					<textarea
						value={editStem}
						onChange={(e) => setEditStem(e.target.value)}
						rows={5}
						className={styles.control}
					/>
				</label>
			</AdminDrawer>

			{dialog}
		</>
	);
}
