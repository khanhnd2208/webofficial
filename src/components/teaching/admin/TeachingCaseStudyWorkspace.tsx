'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';

import { useAdminConfirm } from '@/components/admin/useAdminConfirm';
import { McIcon } from '@/components/myclass/ui';
import { StudioButton, StudioField, StudioTextarea } from '@/components/myclass/admin/studio';
import { teachingApi, AdminApiError } from '@/components/teaching/admin/api';
import { TeachingAppHeader } from '@/components/teaching/admin/TeachingAppHeader';
import { TeachingQuickMenu } from '@/components/teaching/admin/TeachingQuickMenu';
import { TeachingEmpty } from '@/components/teaching/ui/TeachingElements';
import { Dialog, Toast } from '@/components/ui/Dialog';
import { routes } from '@/config/routes';
import type {
	AdminCaseStudyBoard,
	AdminCaseStudyItem,
	CaseImportPreview,
	CaseParseIssue,
} from '@/features/active-recall/caseStudy/types';

const FORMAT_SAMPLE = `#LESSON 1 | Tên bài

#CASE 1 | Tiêu đề case

[INTRO]Câu giới thiệu ngắn hiện trên thẻ trước khi lật (không bắt buộc)[/INTRO]

[CONTEXT]
Bối cảnh…
[/CONTEXT]

[TEACHER_NOTE]Lý thuyết ẩn: … (chỉ giảng viên thấy)[/TEACHER_NOTE]

[QUESTION a]
Câu hỏi…
[/QUESTION]

[HINT]
- [ ] Khái niệm gây nhiễu
- [x] Khái niệm đúng
[/HINT]

[ANSWER a]
Đáp án mẫu, lý thuyết đặt trong [T]**thuật ngữ**: định nghĩa[/T].
[/ANSWER]

[MISTAKE a]
Lỗi thường gặp…
[/MISTAKE]

#END CASE`;

function errorMessage(reason: unknown) {
	if (reason instanceof AdminApiError) {
		const details = reason.details as { errors?: CaseParseIssue[] } | undefined;
		return { message: reason.message, issues: details?.errors ?? [] };
	}
	return {
		message: reason instanceof Error ? reason.message : 'Không thực hiện được thao tác',
		issues: [] as CaseParseIssue[],
	};
}

function IssueList({ tone, issues }: { tone: 'error' | 'warning'; issues: CaseParseIssue[] }) {
	if (!issues.length) return null;
	return (
		<ul
			className={`grid gap-1 rounded-[var(--mc-r-sm)] border px-3 py-2 text-xs ${
				tone === 'error'
					? 'border-error/40 bg-error-subtle text-error'
					: 'border-border bg-surface-sunken text-ink-secondary'
			}`}
		>
			{issues.map((issue, index) => (
				<li key={`${issue.where}-${index}`}>
					<strong>{issue.where}:</strong> {issue.message}
				</li>
			))}
		</ul>
	);
}

function lessonHeading(item: { lessonNumber: number; lessonTitle: string }) {
	if (!item.lessonNumber) return item.lessonTitle || 'Chưa gắn bài';
	return `Bài ${item.lessonNumber}${item.lessonTitle ? ` · ${item.lessonTitle}` : ''}`;
}

export function TeachingCaseStudyWorkspace({
	course,
	board,
}: {
	course: { id: string; courseCode: string; courseName: string; archived: boolean };
	board: AdminCaseStudyBoard;
}) {
	const router = useRouter();
	const { confirm, dialog } = useAdminConfirm();
	const [busy, setBusy] = useState(false);
	const [toast, setToast] = useState('');
	const [error, setError] = useState('');
	const [text, setText] = useState('');
	const [preview, setPreview] = useState<CaseImportPreview | null>(null);
	const [importIssues, setImportIssues] = useState<CaseParseIssue[]>([]);
	const [editing, setEditing] = useState<AdminCaseStudyItem | null>(null);
	const [editSource, setEditSource] = useState('');
	const [editError, setEditError] = useState<{ message: string; issues: CaseParseIssue[] }>({
		message: '',
		issues: [],
	});
	const base = `/api/admin/teaching/courses/${course.id}/case-study`;
	const publishedCount = board.cases.filter((item) => item.status === 'PUBLISHED').length;
	const lessons = useMemo(() => {
		const groups = new Map<string, AdminCaseStudyItem[]>();
		for (const item of board.cases) {
			const key = `${item.lessonNumber}|${item.lessonTitle}`;
			groups.set(key, [...(groups.get(key) ?? []), item]);
		}
		return [...groups.values()];
	}, [board.cases]);

	async function run(action: () => Promise<void>) {
		setBusy(true);
		setError('');
		try {
			await action();
			router.refresh();
		} catch (reason) {
			setError(errorMessage(reason).message);
		} finally {
			setBusy(false);
		}
	}

	async function toggleEnabled() {
		await run(async () => {
			await teachingApi(base, {
				method: 'PATCH',
				body: JSON.stringify({ enabled: !board.enabled }),
			});
			setToast(board.enabled ? 'Đã tắt Case Study.' : 'Đã bật Case Study cho sinh viên.');
		});
	}

	async function checkImport() {
		setBusy(true);
		setError('');
		setImportIssues([]);
		try {
			setPreview(
				await teachingApi<CaseImportPreview>(`${base}/import?dryRun=1`, {
					method: 'POST',
					body: JSON.stringify({ text }),
				}),
			);
		} catch (reason) {
			setPreview(null);
			setError(errorMessage(reason).message);
		} finally {
			setBusy(false);
		}
	}

	async function saveImport() {
		setBusy(true);
		setError('');
		try {
			const result = await teachingApi<{ created: number; updated: number }>(`${base}/import`, {
				method: 'POST',
				body: JSON.stringify({ text }),
			});
			setToast(`Đã thêm ${result.created} case, cập nhật ${result.updated} case.`);
			setText('');
			setPreview(null);
			router.refresh();
		} catch (reason) {
			const { message, issues } = errorMessage(reason);
			setError(message);
			setImportIssues(issues);
		} finally {
			setBusy(false);
		}
	}

	async function setStatus(item: AdminCaseStudyItem, status: AdminCaseStudyItem['status']) {
		await run(async () => {
			await teachingApi(`${base}/${item.id}`, {
				method: 'PATCH',
				body: JSON.stringify({ status }),
			});
		});
	}

	async function remove(item: AdminCaseStudyItem) {
		const ok = await confirm({
			title: 'Xóa case?',
			description: `Xóa vĩnh viễn “Case ${item.number} · ${item.title}”? Thao tác này không thể hoàn tác.`,
			confirmLabel: 'Xóa',
			tone: 'danger',
		});
		if (!ok) return;
		await run(async () => {
			await teachingApi(`${base}/${item.id}`, { method: 'DELETE' });
			setToast('Đã xóa case.');
		});
	}

	function openEdit(item: AdminCaseStudyItem) {
		setEditing(item);
		setEditSource(item.source);
		setEditError({ message: '', issues: [] });
	}

	async function saveEdit() {
		if (!editing) return;
		setBusy(true);
		setEditError({ message: '', issues: [] });
		try {
			await teachingApi(`${base}/${editing.id}`, {
				method: 'PATCH',
				body: JSON.stringify({ source: editSource }),
			});
			setEditing(null);
			setToast('Đã lưu case.');
			router.refresh();
		} catch (reason) {
			setEditError(errorMessage(reason));
		} finally {
			setBusy(false);
		}
	}

	const canImport = Boolean(preview && preview.errors.length === 0 && preview.cases.length > 0);
	const previewCreate = preview?.cases.filter((item) => item.action === 'create').length ?? 0;

	return (
		<div className="py-6 sm:py-8">
			<TeachingAppHeader
				backHref={routes.mySpaceTeachingCourseTab(course.id, 'recall')}
				backLabel="Active Recall"
				eyebrow={`Teaching · ${course.courseCode}`}
				title={`Case Study · ${course.courseName}`}
				description={`${board.cases.length} case · ${publishedCount} đang hiện`}
			/>

			<div className="mt-6 grid gap-6">
				{error ? (
					<p role="alert" className="text-sm font-semibold text-error">
						{error}
					</p>
				) : null}

				<section
					aria-label="Bật tắt Case Study"
					className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--mc-r)] border border-border bg-surface px-4 py-3"
				>
					<div className="min-w-0">
						<h2 className="font-semibold text-ink">Hiện Case Study cho sinh viên</h2>
						<p className="mt-1 text-sm text-ink-secondary">
							{board.enabled
								? 'Đang bật: ô Case Study nằm cuối trang Active Recall của môn và của các lớp.'
								: 'Đang tắt: sinh viên không thấy ô Case Study.'}
							{board.enabled && publishedCount === 0 ? ' Chưa có case nào đang hiện.' : ''}
						</p>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						{board.enabled && publishedCount > 0 && !course.archived ? (
							<Link
								href={routes.publicCourseCaseStudy(course.id)}
								target="_blank"
								rel="noopener"
								className="inline-flex min-h-11 items-center rounded-[var(--mc-r-sm)] px-3 text-sm font-semibold text-accent hover:underline"
							>
								Xem như sinh viên
							</Link>
						) : null}
						<button
							type="button"
							role="switch"
							aria-checked={board.enabled}
							aria-label="Hiện Case Study cho sinh viên"
							disabled={busy}
							onClick={() => void toggleEnabled()}
							className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-50 ${
								board.enabled ? 'border-ink bg-ink' : 'border-border-strong bg-surface-sunken'
							}`}
						>
							<span
								aria-hidden="true"
								className={`inline-block h-5 w-5 rounded-full bg-paper shadow transition-transform ${
									board.enabled ? 'translate-x-6' : 'translate-x-1'
								}`}
							/>
						</button>
					</div>
				</section>

				<section aria-label="Nhập case" className="mc-surface grid gap-3 p-4">
					<div>
						<h2 className="font-semibold text-ink">Nhập case</h2>
						<p className="mt-1 text-sm text-ink-secondary">
							Dán một hoặc nhiều case. Case trùng bài và số sẽ được cập nhật nội dung, case mới sẽ
							hiện ngay khi Case Study đang bật.
						</p>
					</div>
					<details className="text-sm text-ink-secondary">
						<summary className="cursor-pointer font-semibold text-ink">Xem định dạng</summary>
						<pre className="mt-2 overflow-x-auto whitespace-pre-wrap rounded-[var(--mc-r-sm)] bg-surface-sunken p-3 text-xs">
							{FORMAT_SAMPLE}
						</pre>
					</details>
					<StudioField label="Nội dung case">
						<StudioTextarea
							value={text}
							onChange={(event) => {
								setText(event.target.value);
								setPreview(null);
								setImportIssues([]);
							}}
							rows={10}
							placeholder="#LESSON 1 | …"
							className="font-mono text-xs"
						/>
					</StudioField>
					{preview ? (
						<div className="grid gap-2" aria-live="polite">
							<IssueList tone="error" issues={preview.errors} />
							<IssueList tone="warning" issues={preview.warnings} />
							{preview.cases.length ? (
								<p className="text-sm text-ink">
									Tìm thấy <strong>{preview.cases.length}</strong> case: {previewCreate} mới,{' '}
									{preview.cases.length - previewCreate} cập nhật.
								</p>
							) : null}
							<ul className="grid max-h-56 gap-1 overflow-y-auto text-xs text-ink-secondary">
								{preview.cases.map((item) => (
									<li key={`${item.lessonNumber}-${item.number}`}>
										{item.lessonNumber ? `Bài ${item.lessonNumber} · ` : ''}Case {item.number} ·{' '}
										{item.title} — {item.questionCount} câu, {item.hintCount} gợi ý ·{' '}
										{item.action === 'create' ? 'mới' : 'cập nhật'}
									</li>
								))}
							</ul>
						</div>
					) : null}
					<IssueList tone="error" issues={importIssues} />
					<div className="flex flex-wrap gap-2">
						<StudioButton
							variant="secondary"
							disabled={busy || !text.trim()}
							onClick={() => void checkImport()}
						>
							Kiểm tra
						</StudioButton>
						<StudioButton disabled={busy || !canImport} onClick={() => void saveImport()}>
							{canImport ? `Lưu ${preview!.cases.length} case` : 'Lưu'}
						</StudioButton>
					</div>
				</section>

				<section aria-label="Danh sách case" className="grid gap-4">
					{lessons.length ? (
						lessons.map((items) => (
							<div key={`${items[0].lessonNumber}-${items[0].lessonTitle}`} className="grid gap-2">
								<h2 className="text-sm font-semibold text-ink">{lessonHeading(items[0])}</h2>
								<div className="mc-surface overflow-hidden">
									{items.map((item) => (
										<div
											key={item.id}
											className="flex items-start gap-2 border-b border-border/70 px-4 py-3 last:border-b-0"
										>
											<div className="min-w-0 flex-1">
												<p className="text-sm font-semibold text-ink">
													Case {item.number} · {item.title}
												</p>
												<p className="mt-1 text-xs text-ink-secondary tabular-nums">
													{item.questionCount} câu · {item.hintCount} gợi ý ·{' '}
													{item.status === 'PUBLISHED' ? 'Đang hiện' : 'Đang ẩn'}
												</p>
												{item.teacherNote ? (
													<p className="mt-1 flex items-start gap-1 text-xs text-ink-tertiary">
														<McIcon name="visibility_off" size={13} className="mt-0.5 shrink-0" />
														<span>{item.teacherNote}</span>
													</p>
												) : null}
											</div>
											<TeachingQuickMenu
												label={`Thao tác Case ${item.number}`}
												disabled={busy}
												items={[
													{ id: 'edit', label: 'Sửa nội dung', onSelect: () => openEdit(item) },
													item.status === 'PUBLISHED'
														? {
																id: 'hide',
																label: 'Ẩn với sinh viên',
																onSelect: () => void setStatus(item, 'DRAFT'),
															}
														: {
																id: 'show',
																label: 'Hiện cho sinh viên',
																onSelect: () => void setStatus(item, 'PUBLISHED'),
															},
													{
														id: 'delete',
														label: 'Xóa vĩnh viễn',
														tone: 'danger',
														onSelect: () => void remove(item),
													},
												]}
											/>
										</div>
									))}
								</div>
							</div>
						))
					) : (
						<TeachingEmpty
							icon="recall"
							title="Chưa có case"
							description="Dán nội dung case ở trên để bắt đầu."
						/>
					)}
				</section>
			</div>

			<Toast message={toast} visible={Boolean(toast)} onDismiss={() => setToast('')} />
			<Dialog
				open={Boolean(editing)}
				onClose={() => {
					if (!busy) setEditing(null);
				}}
				title={editing ? `Sửa Case ${editing.number}` : 'Sửa case'}
				description="Sửa trực tiếp theo định dạng. Dòng #LESSON không cần thiết; case giữ nguyên bài."
				className="sm:max-w-3xl"
			>
				<form
					className="grid gap-3"
					onSubmit={(event) => {
						event.preventDefault();
						void saveEdit();
					}}
				>
					{editError.message ? (
						<p role="alert" className="text-sm font-semibold text-error">
							{editError.message}
						</p>
					) : null}
					<IssueList tone="error" issues={editError.issues} />
					<StudioTextarea
						aria-label="Nội dung case"
						value={editSource}
						onChange={(event) => setEditSource(event.target.value)}
						rows={18}
						className="font-mono text-xs"
					/>
					<div className="flex justify-end gap-2">
						<StudioButton variant="quiet" onClick={() => setEditing(null)} disabled={busy}>
							Hủy
						</StudioButton>
						<StudioButton type="submit" disabled={busy || !editSource.trim()}>
							Lưu
						</StudioButton>
					</div>
				</form>
			</Dialog>
			{dialog}
		</div>
	);
}
