'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminBadge, AdminButton, AdminCard, AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { AdminTabs } from '@/components/admin/AdminTabs';
import {
	buildCsvFixPrompt,
	buildTestBundlePrompt,
} from '@/features/myspace-tests/prompts/testBundlePrompt';
import { routes } from '@/config/routes';
import { adminFetch } from '@/lib/admin/client';
import type { SubjectWithCounts } from '@/features/myspace-tests';

type Preview = {
	meta: {
		title: string;
		slug: string | null;
		description: string;
		subject: string;
		questionCount: number | null;
		status: 'DRAFT' | 'PUBLISHED';
	};
	questionCount: number;
	sampleStems: string[];
	errors: Array<{ row: number; missing: string[]; message?: string }>;
	metaErrors: string[];
	canImport: boolean;
};

type ImportResult = {
	test: { id: string; slug: string; title: string; status: string };
	imported: number;
	preview: Preview;
};

type Mode = 'smart' | 'file';

export default function ImportCsvClient() {
	const router = useRouter();
	const [mode, setMode] = useState<Mode>('smart');

	// Smart import state
	const [rawData, setRawData] = useState('');
	const [prompt, setPrompt] = useState('');
	const [aiCsv, setAiCsv] = useState('');
	const [preview, setPreview] = useState<Preview | null>(null);
	const [subjects, setSubjects] = useState<SubjectWithCounts[]>([]);
	const [subjectId, setSubjectId] = useState('');
	const [title, setTitle] = useState('');
	const [description, setDescription] = useState('');
	const [questionCount, setQuestionCount] = useState(10);
	const [status, setStatus] = useState<'DRAFT' | 'PUBLISHED'>('PUBLISHED');
	const [newSubjectName, setNewSubjectName] = useState('');
	const [copied, setCopied] = useState(false);
	const [fixCopied, setFixCopied] = useState(false);

	// File import state
	const [file, setFile] = useState<File | null>(null);
	const [filePreview, setFilePreview] = useState<Preview | null>(null);

	const [busy, setBusy] = useState(false);
	const [importing, setImporting] = useState(false);
	const [result, setResult] = useState<ImportResult | null>(null);
	const [error, setError] = useState<string | null>(null);

	const loadSubjects = useCallback(async () => {
		const data = await adminFetch<{ items: SubjectWithCounts[] }>('/api/admin/myspace-subjects');
		if (data?.items) setSubjects(data.items);
	}, []);

	useEffect(() => {
		void loadSubjects();
	}, [loadSubjects]);

	function buildPrompt() {
		setError(null);
		setResult(null);
		setPrompt(buildTestBundlePrompt(rawData));
	}

	async function copyPrompt() {
		if (!prompt) return;
		await navigator.clipboard.writeText(prompt);
		setCopied(true);
		setTimeout(() => setCopied(false), 2000);
	}

	const hasPreviewErrors = Boolean(
		preview && (preview.errors.length > 0 || preview.metaErrors.length > 0 || !preview.canImport),
	);

	async function copyFixPrompt() {
		if (!preview || !aiCsv.trim()) return;
		const fixPrompt = buildCsvFixPrompt({
			csv: aiCsv,
			errors: preview.errors,
			metaErrors: preview.metaErrors,
		});
		await navigator.clipboard.writeText(fixPrompt);
		setFixCopied(true);
		setTimeout(() => setFixCopied(false), 2000);
	}

	async function validateAiCsv() {
		if (!aiCsv.trim()) {
			setError('Dán CSV kết quả từ AI trước');
			return;
		}
		setBusy(true);
		setError(null);
		setResult(null);
		setPreview(null);
		setFixCopied(false);
		try {
			const data = await adminFetch<Preview>('/api/admin/myspace-tests/import?dryRun=1', {
				method: 'POST',
				body: JSON.stringify({ text: aiCsv, allowMissingMeta: true }),
			});
			setPreview(data);
			if (data.meta.title && !title) setTitle(data.meta.title);
			if (data.meta.description && !description) {
				setDescription(data.meta.description);
			}
			if (data.questionCount > 0) {
				setQuestionCount(data.meta.questionCount ?? Math.min(data.questionCount, 20));
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không kết nối được server');
		} finally {
			setBusy(false);
		}
	}

	async function createSubjectQuick() {
		if (!newSubjectName.trim()) return;
		try {
			const created = await adminFetch<{ id: string; name: string }>(
				'/api/admin/myspace-subjects',
				{
					method: 'POST',
					body: JSON.stringify({ name: newSubjectName.trim() }),
				},
			);
			await loadSubjects();
			setSubjectId(created.id);
			setNewSubjectName('');
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không tạo được môn');
		}
	}

	async function saveSmartImport() {
		if (!preview?.canImport || !subjectId || !title.trim()) return;
		setImporting(true);
		setError(null);
		try {
			const data = await adminFetch<ImportResult>('/api/admin/myspace-tests/import', {
				method: 'POST',
				body: JSON.stringify({
					text: aiCsv,
					meta: {
						subjectId,
						title: title.trim(),
						description: description.trim() || undefined,
						questionCount,
						status,
					},
				}),
			});
			setResult(data);
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không kết nối được server');
		} finally {
			setImporting(false);
		}
	}

	async function runFilePreview(selected: File) {
		setBusy(true);
		setError(null);
		setResult(null);
		setFilePreview(null);
		try {
			const form = new FormData();
			form.append('file', selected);
			const data = await adminFetch<Preview>('/api/admin/myspace-tests/import?dryRun=1', {
				method: 'POST',
				body: form,
			});
			setFilePreview(data);
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không kết nối được server');
		} finally {
			setBusy(false);
		}
	}

	async function onFileImport() {
		if (!file || !filePreview?.canImport) return;
		setImporting(true);
		setError(null);
		try {
			const form = new FormData();
			form.append('file', file);
			const data = await adminFetch<ImportResult>('/api/admin/myspace-tests/import', {
				method: 'POST',
				body: form,
			});
			setResult(data);
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không kết nối được server');
		} finally {
			setImporting(false);
		}
	}

	return (
		<div className={styles.page}>
			<AdminPageHeader
				breadcrumbs={[{ label: 'Bài kiểm tra My Space', href: routes.admin.myspaceTests }]}
				title="Import bài test"
				description="Dán dữ liệu thô → copy prompt cho AI → dán CSV plain text từ chat → chọn môn và lưu."
				actions={
					<AdminLink href={routes.admin.myspaceTests} icon="back" tone="quiet" size="sm">
						Danh sách bài test
					</AdminLink>
				}
			/>

			<div className={`max-w-4xl ${styles.stack}`}>
				<AdminTabs
					ariaLabel="Chế độ import bài test"
					activeId={mode}
					onSelect={(id) => setMode(id as Mode)}
					tabs={[
						{ id: 'smart', label: 'Import thông minh (AI)' },
						{ id: 'file', label: 'Import từ file CSV' },
					]}
				/>

				{error ? (
					<div className={styles.feedback} data-error="true" role="alert">
						{error}
					</div>
				) : null}

				{mode === 'smart' ? (
					<div className={styles.stack}>
						<AdminCard title="Bước 1 · Dán dữ liệu thô">
							<div className={`p-5 ${styles.stack}`}>
								<textarea
									value={rawData}
									onChange={(e) => setRawData(e.target.value)}
									rows={7}
									placeholder="Dán bộ câu hỏi (Word / PDF / Excel / text lộn xộn)…"
									className={`${styles.control} font-mono text-xs`}
								/>
								<div>
									<AdminButton
										type="button"
										tone="primary"
										onClick={buildPrompt}
										disabled={!rawData.trim()}
									>
										Sinh prompt
									</AdminButton>
								</div>
							</div>
						</AdminCard>

						{prompt ? (
							<section className={styles.card} aria-label="Bước 2">
								<header className={styles.cardHeader}>
									<h2 className={styles.cardTitle}>Bước 2 · Copy prompt đưa vào AI</h2>
									<AdminButton
										type="button"
										tone="secondary"
										size="sm"
										onClick={() => void copyPrompt()}
									>
										{copied ? 'Đã copy' : 'Copy prompt'}
									</AdminButton>
								</header>
								<div className="p-5">
									<pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg border border-border bg-surface-secondary p-3 font-mono text-xs text-foreground">
										{prompt}
									</pre>
								</div>
							</section>
						) : null}

						<AdminCard title="Bước 3 · Dán CSV từ AI & kiểm tra">
							<div className={`p-5 ${styles.stack}`}>
								<textarea
									value={aiCsv}
									onChange={(e) => setAiCsv(e.target.value)}
									rows={7}
									placeholder="Dán CSV plain text từ chat AI (bắt đầu bằng dòng header)…"
									className={`${styles.control} font-mono text-xs`}
								/>
								<div>
									<AdminButton
										type="button"
										tone="secondary"
										onClick={() => void validateAiCsv()}
										disabled={busy || !aiCsv.trim()}
									>
										{busy ? 'Đang kiểm tra…' : 'Kiểm tra cấu trúc'}
									</AdminButton>
								</div>

								{preview ? (
									<div className="space-y-3 border-t border-border pt-4">
										<div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
											<AdminBadge tone={preview.canImport ? 'success' : 'warning'} dot>
												{preview.questionCount} câu hợp lệ
											</AdminBadge>
											{preview.errors.length > 0 ? (
												<AdminBadge tone="danger">{preview.errors.length} dòng lỗi</AdminBadge>
											) : null}
										</div>
										{preview.metaErrors.length > 0 ? (
											<ul className="space-y-1 text-sm text-error">
												{preview.metaErrors.map((msg) => (
													<li key={msg}>{msg}</li>
												))}
											</ul>
										) : null}
										{preview.errors.length > 0 ? (
											<ul className="max-h-40 divide-y divide-border overflow-auto rounded-lg border border-border bg-surface-secondary text-xs">
												{preview.errors.map((err) => (
													<li
														key={`${err.row}-${err.missing.join(',')}`}
														className="px-3 py-2 text-foreground-secondary"
													>
														Dòng {err.row}: {err.message ?? `thiếu ${err.missing.join(', ')}`}
													</li>
												))}
											</ul>
										) : null}
										{hasPreviewErrors ? (
											<div className="rounded-lg border border-warning-border bg-warning-subtle p-3.5">
												<p className="text-sm text-foreground">
													CSV chưa đạt. Copy prompt sửa lỗi gửi lại AI, rồi dán CSV mới vào ô trên
													và kiểm tra lại.
												</p>
												<AdminButton
													type="button"
													tone="primary"
													size="sm"
													onClick={() => void copyFixPrompt()}
													className="mt-3"
												>
													{fixCopied ? 'Đã copy prompt sửa' : 'Copy prompt sửa lỗi'}
												</AdminButton>
											</div>
										) : null}
										{preview.sampleStems.length > 0 ? (
											<ol className="list-decimal space-y-1 pl-5 text-sm text-foreground">
												{preview.sampleStems.map((stem, i) => (
													<li key={`${i}-${stem.slice(0, 24)}`}>{stem}</li>
												))}
											</ol>
										) : null}
									</div>
								) : null}
							</div>
						</AdminCard>

						{preview?.canImport ? (
							<AdminCard title="Bước 4 · Chọn môn, đặt tên & lưu">
								<div className={`p-5 ${styles.stack}`}>
									<div className="grid gap-4 sm:grid-cols-2">
										<label className={styles.field}>
											<span>Môn học</span>
											<select
												required
												value={subjectId}
												onChange={(e) => setSubjectId(e.target.value)}
												className={styles.control}
											>
												<option value="">— Chọn môn —</option>
												{subjects.map((s) => (
													<option key={s.id} value={s.id}>
														{s.name}
													</option>
												))}
											</select>
										</label>

										<div className={styles.field}>
											<span>Hoặc tạo môn mới</span>
											<div className="flex gap-2">
												<input
													value={newSubjectName}
													onChange={(e) => setNewSubjectName(e.target.value)}
													placeholder="Tên môn mới…"
													className={`${styles.control} min-w-0 flex-1`}
												/>
												<AdminButton
													type="button"
													tone="secondary"
													onClick={() => void createSubjectQuick()}
												>
													Thêm môn
												</AdminButton>
											</div>
										</div>
									</div>

									<label className={styles.field}>
										<span>Tên bài test</span>
										<input
											required
											value={title}
											onChange={(e) => setTitle(e.target.value)}
											className={styles.control}
										/>
									</label>

									<label className={styles.field}>
										<span>Mô tả</span>
										<textarea
											value={description}
											onChange={(e) => setDescription(e.target.value)}
											rows={2}
											className={styles.control}
										/>
									</label>

									<div className="grid gap-4 sm:grid-cols-2">
										<label className={styles.field}>
											<span>Số câu mỗi lần làm</span>
											<input
												type="number"
												min={1}
												max={preview.questionCount}
												value={questionCount}
												onChange={(e) => setQuestionCount(Number(e.target.value))}
												className={`${styles.control} tabular-nums`}
											/>
										</label>
										<label className={styles.field}>
											<span>Trạng thái</span>
											<select
												value={status}
												onChange={(e) => setStatus(e.target.value as 'DRAFT' | 'PUBLISHED')}
												className={styles.control}
											>
												<option value="PUBLISHED">Xuất bản</option>
												<option value="DRAFT">Nháp</option>
											</select>
										</label>
									</div>

									<div className="border-t border-border pt-4">
										<AdminButton
											type="button"
											tone="primary"
											disabled={importing || !subjectId || !title.trim() || !preview.canImport}
											onClick={() => void saveSmartImport()}
										>
											{importing ? 'Đang lưu…' : 'Lưu bài test'}
										</AdminButton>
									</div>
								</div>
							</AdminCard>
						) : null}
					</div>
				) : (
					<section className={styles.card} aria-label="Import file CSV bundle">
						<header className={styles.cardHeader}>
							<h2 className={styles.cardTitle}>Import file CSV bundle</h2>
							<a
								href="/sample-myspace-test.csv"
								download
								className="text-xs font-medium text-accent hover:underline"
							>
								Tải file mẫu (.csv)
							</a>
						</header>
						<div className={`p-5 ${styles.stack}`}>
							<p className="text-sm text-muted">
								Một file gồm metadata bài test và toàn bộ câu hỏi.
							</p>
							<input
								type="file"
								accept=".csv,text/csv"
								onChange={(e) => {
									const selected = e.target.files?.[0] ?? null;
									setFile(selected);
									setFilePreview(null);
									setResult(null);
									if (selected) void runFilePreview(selected);
								}}
								className="block w-full rounded-lg border border-dashed border-border bg-surface-secondary px-4 py-4 text-sm text-foreground file:mr-3 file:rounded-md file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-foreground hover:file:bg-surface-hover"
							/>
							{busy ? <p className="text-sm text-muted">Đang phân tích…</p> : null}
							{filePreview ? (
								<div className="space-y-3 rounded-lg border border-border bg-surface-secondary p-4 text-sm">
									<div className="flex flex-wrap items-center justify-between gap-2">
										<p className="font-semibold text-foreground">
											{filePreview.meta.title || '(thiếu tiêu đề)'}
										</p>
										<AdminBadge tone={filePreview.canImport ? 'success' : 'warning'} dot>
											{filePreview.questionCount} câu
										</AdminBadge>
									</div>
									<p className="text-xs text-muted">
										{filePreview.meta.subject || '(thiếu môn)'} · Trạng thái:{' '}
										{filePreview.meta.status}
									</p>
									<AdminButton
										type="button"
										tone="primary"
										disabled={!filePreview.canImport || importing}
										onClick={() => void onFileImport()}
									>
										{importing ? 'Đang import…' : 'Import file'}
									</AdminButton>
								</div>
							) : null}
						</div>
					</section>
				)}

				{result ? (
					<AdminCard title="Đã import thành công">
						<div className={`p-5 ${styles.stack}`}>
							<p className="text-sm font-medium text-foreground">
								Đã tạo “{result.test.title}” · {result.imported} câu hỏi
								{result.test.status === 'PUBLISHED' ? ' · đã xuất bản' : ''}
							</p>
							<div className="flex flex-wrap gap-2">
								<AdminLink
									href={routes.admin.myspaceTestEdit(result.test.id)}
									tone="primary"
									size="sm"
								>
									Sửa bài test
								</AdminLink>
								<Link
									href={routes.mySpaceTests}
									target="_blank"
									className={`${styles.button} ${styles.secondary} ${styles.buttonSm}`}
								>
									Xem trang Tests ↗
								</Link>
								<AdminLink href={routes.admin.myspaceTests} tone="quiet" size="sm">
									Danh sách bài test
								</AdminLink>
							</div>
						</div>
					</AdminCard>
				) : null}
			</div>
		</div>
	);
}
