'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { AdminEmptyState, AdminErrorState } from '@/components/admin/AdminPageHeader';
import { AdminButton, AdminCard } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { useAdminConfirm } from '@/components/admin/useAdminConfirm';
import type { SubjectWithCounts } from '@/features/myspace-tests';
import { adminFetch } from '@/lib/admin/client';

export default function SubjectsClient({ initial }: { initial: SubjectWithCounts[] }) {
	const router = useRouter();
	const { confirm, dialog } = useAdminConfirm();
	const [name, setName] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [editingId, setEditingId] = useState<string | null>(null);
	const [editName, setEditName] = useState('');

	async function onCreate(e: React.FormEvent) {
		e.preventDefault();
		if (!name.trim()) return;
		setBusy(true);
		setError(null);
		try {
			await adminFetch('/api/admin/myspace-subjects', {
				method: 'POST',
				body: JSON.stringify({ name: name.trim() }),
			});
			setName('');
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không kết nối được server');
		} finally {
			setBusy(false);
		}
	}

	async function onSaveEdit(id: string) {
		if (!editName.trim()) return;
		setBusy(true);
		setError(null);
		try {
			await adminFetch(`/api/admin/myspace-subjects/${id}`, {
				method: 'PATCH',
				body: JSON.stringify({ name: editName.trim() }),
			});
			setEditingId(null);
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không kết nối được server');
		} finally {
			setBusy(false);
		}
	}

	async function onDelete(subject: SubjectWithCounts) {
		const ok = await confirm({
			title: 'Xóa môn học',
			description: `Xóa môn “${subject.name}”?`,
			confirmLabel: 'Xóa',
		});
		if (!ok) return;
		setBusy(true);
		setError(null);
		try {
			await adminFetch(`/api/admin/myspace-subjects/${subject.id}`, {
				method: 'DELETE',
			});
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không kết nối được server');
		} finally {
			setBusy(false);
		}
	}

	return (
		<>
			<div className={styles.stack}>
				{error ? <AdminErrorState title="Không cập nhật được môn học" description={error} /> : null}

				<form onSubmit={onCreate} className={styles.toolbar}>
					<label className={styles.field}>
						Tên môn mới
						<input
							value={name}
							onChange={(e) => setName(e.target.value)}
							placeholder="Ví dụ: Principles of Management"
							className={styles.control}
						/>
					</label>
					<AdminButton type="submit" icon="plus" disabled={busy || !name.trim()}>
						Tạo môn
					</AdminButton>
				</form>

				<AdminCard title="Danh sách môn học" count={initial.length}>
					{initial.length === 0 ? (
						<div className="p-6">
							<AdminEmptyState
								icon="courses"
								title="Chưa có môn học nào"
								description="Tạo môn mới ở thanh phía trên."
							/>
						</div>
					) : (
						<ul className={styles.cardRows}>
							{initial.map((s) => (
								<li
									key={s.id}
									className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
								>
									<div className="min-w-0 flex-1">
										{editingId === s.id ? (
											<input
												aria-label="Tên môn học"
												value={editName}
												onChange={(e) => setEditName(e.target.value)}
												className={`${styles.control} max-w-md`}
											/>
										) : (
											<>
												<p className="text-sm font-semibold text-foreground">{s.name}</p>
												<p className={`${styles.meta} mt-0.5 tabular-nums`}>
													/{s.slug} · {s.testCount} bài test · {s.questionCount} câu hỏi
												</p>
											</>
										)}
									</div>
									<div className="flex flex-wrap gap-1.5">
										{editingId === s.id ? (
											<>
												<AdminButton
													type="button"
													size="sm"
													disabled={busy}
													onClick={() => void onSaveEdit(s.id)}
												>
													Lưu
												</AdminButton>
												<AdminButton
													type="button"
													tone="secondary"
													size="sm"
													onClick={() => setEditingId(null)}
												>
													Hủy
												</AdminButton>
											</>
										) : (
											<>
												<AdminButton
													type="button"
													tone="secondary"
													size="sm"
													onClick={() => {
														setEditingId(s.id);
														setEditName(s.name);
													}}
												>
													Sửa
												</AdminButton>
												<AdminButton
													type="button"
													tone="danger"
													size="sm"
													disabled={busy}
													onClick={() => void onDelete(s)}
												>
													Xóa
												</AdminButton>
											</>
										)}
									</div>
								</li>
							))}
						</ul>
					)}
				</AdminCard>
			</div>
			{dialog}
		</>
	);
}
