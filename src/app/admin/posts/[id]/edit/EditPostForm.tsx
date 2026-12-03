'use client';

import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminBadge, AdminButton, AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { Icon } from '@/components/ui/Icon';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import TagInput from '@/components/forms/TagInput';
import ThumbnailUpload from '@/components/forms/ThumbnailUpload';
import DualLanguageEditor from '@/components/forms/DualLanguageEditor';
import { POST_CATEGORIES } from '@/config/post';
import { JOURNAL_COLLECTIONS, JOURNAL_CONTENT_TYPES, JOURNAL_PILLARS } from '@/content/journal';
import { slugify } from '@/utils/slugify';
import { adminFetch } from '@/lib/admin/client';

type AdminPost = {
	id: string;
	title: string;
	slug: string;
	summary: string;
	content: string;
	contentEn?: string;
	contentFormat?: 'markdown' | 'html';
	category: string;
	tags: string[];
	pillarSlug?: string;
	contentType?: string;
	collectionSlugs?: string[];
	isFeatured?: boolean;
	thumbnailUrl?: string;
	chapterNumber?: number;
	isPinned?: boolean;
	isPublished: boolean;
};

type SaveState =
	| { status: 'idle' }
	| { status: 'saving' }
	| { status: 'saved' }
	| { status: 'error'; message: string };

/** Strip HTML tags to get plain text for word count */
function htmlToPlainText(html: string): string {
	return html
		.replace(/<[^>]*>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

async function uploadImage(file: File): Promise<string> {
	const fd = new FormData();
	fd.append('file', file);
	const data = await adminFetch<{ url?: string }>('/api/uploads', { method: 'POST', body: fd });
	if (!data?.url) throw new Error('Upload failed');
	return data.url;
}

export default function EditPostForm({ initial }: { initial: AdminPost }) {
	const [title, setTitle] = useState(initial.title);
	const [slug, setSlug] = useState(initial.slug);
	const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
	const [summary, setSummary] = useState(initial.summary);
	const [category, setCategory] = useState(initial.category || 'Uncategorized');
	const [tags, setTags] = useState<string[]>(initial.tags);
	const [pillarSlug, setPillarSlug] = useState(initial.pillarSlug ?? '');
	const [contentType, setContentType] = useState(initial.contentType ?? '');
	const [collectionSlugs, setCollectionSlugs] = useState<string[]>(initial.collectionSlugs ?? []);
	const [isFeatured, setIsFeatured] = useState(Boolean(initial.isFeatured));
	const [tagSuggestions, setTagSuggestions] = useState<string[]>([]);
	const [thumbnailUrl, setThumbnailUrl] = useState(initial.thumbnailUrl ?? '');
	const [chapterNumber, setChapterNumber] = useState(
		initial.chapterNumber != null ? String(initial.chapterNumber) : '',
	);
	const [isPinned, setIsPinned] = useState(Boolean(initial.isPinned));
	const [isPublished, setIsPublished] = useState(Boolean(initial.isPublished));
	const [content, setContent] = useState(initial.content);
	const [contentEn, setContentEn] = useState(initial.contentEn ?? '');
	const [saveState, setSaveState] = useState<SaveState>({ status: 'idle' });

	// For legacy markdown posts, the content is stored as markdown.
	// The editor always outputs HTML from now on.
	// When editing a markdown post, the editor receives the raw markdown as initial content
	// and Tiptap will render it as best-effort text; saving will convert it to HTML format.
	const isLegacyMarkdown = (initial.contentFormat ?? 'markdown') === 'markdown';

	const isSavingRef = useRef(false);

	// Word & character count from HTML content
	const plainText = useMemo(() => htmlToPlainText(content), [content]);
	const wordCount = useMemo(() => plainText.split(/\s+/).filter(Boolean).length, [plainText]);
	const charCount = useMemo(() => plainText.length, [plainText]);

	// Track dirty state for unsaved changes warning
	const isDirty = useMemo(() => {
		if (saveState.status === 'saved') return false;
		return (
			title !== initial.title ||
			content !== initial.content ||
			contentEn !== (initial.contentEn ?? '') ||
			summary !== initial.summary ||
			category !== (initial.category || 'Uncategorized') ||
			JSON.stringify(tags) !== JSON.stringify(initial.tags) ||
			thumbnailUrl !== (initial.thumbnailUrl ?? '') ||
			chapterNumber !== (initial.chapterNumber != null ? String(initial.chapterNumber) : '') ||
			isPinned !== Boolean(initial.isPinned) ||
			isPublished !== Boolean(initial.isPublished)
		);
	}, [
		title,
		content,
		contentEn,
		summary,
		category,
		tags,
		thumbnailUrl,
		chapterNumber,
		isPinned,
		isPublished,
		saveState.status,
		initial,
	]);

	useEffect(() => {
		if (!isDirty) return;
		function onBeforeUnload(e: BeforeUnloadEvent) {
			e.preventDefault();
		}
		window.addEventListener('beforeunload', onBeforeUnload);
		return () => window.removeEventListener('beforeunload', onBeforeUnload);
	}, [isDirty]);

	// ─── Save handler ───
	const onSave = useCallback(async () => {
		if (isSavingRef.current) return;
		isSavingRef.current = true;
		setSaveState({ status: 'saving' });
		try {
			await adminFetch(`/api/admin/posts/${initial.id}`, {
				method: 'PATCH',
				body: JSON.stringify({
					title,
					slug,
					summary,
					content,
					contentEn,
					category,
					tags,
					pillarSlug: pillarSlug || undefined,
					contentType: contentType || undefined,
					collectionSlugs,
					isFeatured,
					contentFormat: 'html',
					thumbnailUrl: thumbnailUrl || undefined,
					chapterNumber: chapterNumber ? Number(chapterNumber) : undefined,
					isPinned,
					isPublished,
				}),
			});
			setSaveState({ status: 'saved' });
			// Auto-clear saved status after 3s so user can edit & save again
			setTimeout(
				() => setSaveState((prev) => (prev.status === 'saved' ? { status: 'idle' } : prev)),
				3000,
			);
		} catch (e) {
			setSaveState({ status: 'error', message: e instanceof Error ? e.message : 'Unknown error' });
		} finally {
			isSavingRef.current = false;
		}
	}, [
		title,
		slug,
		summary,
		content,
		contentEn,
		category,
		tags,
		pillarSlug,
		contentType,
		collectionSlugs,
		isFeatured,
		thumbnailUrl,
		chapterNumber,
		isPinned,
		isPublished,
		initial.id,
	]);

	// ─── Cmd+S / Ctrl+S keyboard shortcut ───
	useEffect(() => {
		function handleSave(e: KeyboardEvent) {
			if ((e.metaKey || e.ctrlKey) && e.key === 's') {
				e.preventDefault();
				void onSave();
			}
		}
		window.addEventListener('keydown', handleSave);
		return () => window.removeEventListener('keydown', handleSave);
	}, [onSave]);

	useEffect(() => {
		if (slugManuallyEdited) return;
		setSlug(slugify(title));
	}, [title, slugManuallyEdited]);

	// Fetch existing tags for suggestions
	useEffect(() => {
		void (async () => {
			try {
				const data = await adminFetch<string[]>('/api/posts/tags');
				if (Array.isArray(data)) setTagSuggestions(data);
			} catch {
				/* ignore */
			}
		})();
	}, []);

	return (
		<div className={`${styles.page} ${styles.wide}`}>
			<AdminPageHeader
				breadcrumbs={[{ label: 'Bài viết', href: '/admin/posts' }]}
				title="Chỉnh sửa bài viết"
				badge={
					<AdminBadge tone={isPublished ? 'success' : 'warning'} dot>
						{isPublished ? 'Đã xuất bản' : 'Bản nháp'}
					</AdminBadge>
				}
				description={<span className="font-mono text-xs">ID: {initial.id}</span>}
				actions={
					<>
						<AdminLink href="/admin/posts" icon="back" tone="quiet" size="sm">
							Danh sách
						</AdminLink>
						<AdminLink href="/admin/posts/create" icon="plus" tone="secondary" size="sm">
							Viết mới
						</AdminLink>
						{isPublished ? (
							<Link
								className={`${styles.button} ${styles.secondary} ${styles.buttonSm}`}
								href={`/trai-nghiem/${slug}`}
								target="_blank"
							>
								Xem public ↗
							</Link>
						) : null}
						<AdminButton
							type="button"
							tone="primary"
							size="sm"
							onClick={() => void onSave()}
							disabled={saveState.status === 'saving'}
						>
							{saveState.status === 'saving'
								? 'Đang lưu…'
								: saveState.status === 'saved'
									? 'Đã lưu'
									: 'Lưu thay đổi'}
						</AdminButton>
					</>
				}
			/>

			<div className={styles.stack}>
				{saveState.status === 'error' ? (
					<div className={styles.feedback} data-error="true" role="alert">
						{saveState.message}
					</div>
				) : null}
				{saveState.status === 'saved' ? (
					<div className={styles.feedback} role="status">
						Đã lưu thành công.
					</div>
				) : null}
				{isLegacyMarkdown ? (
					<div className="flex items-center gap-2 rounded-lg border border-accent-border bg-accent-subtle px-4 py-2.5 text-sm text-accent">
						<Icon name="info" className="h-4 w-4 shrink-0" />
						Bài viết này đang ở định dạng Markdown cũ. Khi lưu, nội dung sẽ được chuyển sang HTML.
					</div>
				) : null}

				<section className={styles.card} aria-label="Thông tin & phân loại">
					<header className={styles.cardHeader}>
						<h2 className={styles.cardTitle}>Thông tin &amp; phân loại</h2>
						{isDirty && saveState.status !== 'saving' ? (
							<AdminBadge tone="warning" dot>
								Có thay đổi chưa lưu
							</AdminBadge>
						) : null}
					</header>
					<div className="grid gap-4 p-5 md:grid-cols-2">
						<label className={styles.field}>
							<span>Tiêu đề</span>
							<input
								value={title}
								onChange={(e) => setTitle(e.target.value)}
								className={styles.control}
								placeholder="Tiêu đề bài viết"
							/>
						</label>

						<label className={styles.field}>
							<span>Slug</span>
							<input
								value={slug}
								onChange={(e) => {
									setSlugManuallyEdited(true);
									setSlug(slugify(e.target.value));
								}}
								className={`${styles.control} font-mono`}
								placeholder="tieu-de-bai-viet"
							/>
							<span className="text-xs font-normal text-muted">
								Tự động từ tiêu đề. Chỉnh để tùy chỉnh URL.
							</span>
						</label>

						<label className={`${styles.field} md:col-span-2`}>
							<span>Tóm tắt (tùy chọn)</span>
							<textarea
								value={summary}
								onChange={(e) => setSummary(e.target.value)}
								className={styles.control}
								rows={2}
								placeholder="Mô tả ngắn cho SEO (không bắt buộc)"
							/>
						</label>

						<label className={styles.field}>
							<span>Chủ đề (legacy)</span>
							<select
								value={category}
								onChange={(e) => setCategory(e.target.value)}
								className={styles.control}
							>
								{POST_CATEGORIES.map((c) => (
									<option key={c} value={c}>
										{c}
									</option>
								))}
							</select>
						</label>

						<label className={styles.field}>
							<span>Pillar</span>
							<select
								value={pillarSlug}
								onChange={(e) => setPillarSlug(e.target.value)}
								className={styles.control}
							>
								<option value="">— Chưa gán —</option>
								{JOURNAL_PILLARS.map((p) => (
									<option key={p.slug} value={p.slug}>
										{p.label}
									</option>
								))}
							</select>
						</label>

						<label className={styles.field}>
							<span>Content type</span>
							<select
								value={contentType}
								onChange={(e) => setContentType(e.target.value)}
								className={styles.control}
							>
								<option value="">— Chưa gán —</option>
								{JOURNAL_CONTENT_TYPES.map((t) => (
									<option key={t.slug} value={t.slug}>
										{t.label}
									</option>
								))}
							</select>
						</label>

						<label className={styles.field}>
							<span>Chapter Number</span>
							<input
								type="number"
								min="1"
								value={chapterNumber}
								onChange={(e) => setChapterNumber(e.target.value)}
								className={`${styles.control} tabular-nums`}
								placeholder="VD: 1, 2, 3..."
							/>
							<span className="text-xs font-normal text-muted">
								Số thứ tự chapter. Hiển thị dạng &quot;Chapter 1&quot;, &quot;Chapter 2&quot;…
							</span>
						</label>

						<div className={`${styles.field} md:col-span-2`}>
							<span>Collections</span>
							<div className="flex flex-wrap gap-3 pt-1">
								{JOURNAL_COLLECTIONS.map((c) => {
									const checked = collectionSlugs.includes(c.slug);
									return (
										<label
											key={c.slug}
											className="inline-flex items-center gap-2 text-sm font-normal text-foreground"
										>
											<input
												type="checkbox"
												checked={checked}
												className="h-4 w-4 rounded border-border accent-accent"
												onChange={() => {
													setCollectionSlugs((prev) =>
														checked ? prev.filter((s) => s !== c.slug) : [...prev, c.slug],
													);
												}}
											/>
											{c.title}
										</label>
									);
								})}
							</div>
						</div>

						<div className={styles.field}>
							<span>Tags</span>
							<TagInput tags={tags} onChange={setTags} suggestions={tagSuggestions} />
						</div>

						<ThumbnailUpload value={thumbnailUrl} onChange={setThumbnailUrl} />

						<div className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-border pt-4 md:col-span-2">
							<label className="flex items-center gap-2 text-sm text-foreground">
								<input
									type="checkbox"
									checked={isPublished}
									onChange={(e) => setIsPublished(e.target.checked)}
									className="h-4 w-4 rounded border-border accent-accent"
								/>
								<span className="font-medium">Xuất bản</span>
								<AdminBadge tone={isPublished ? 'success' : 'warning'}>
									{isPublished ? 'LIVE' : 'DRAFT'}
								</AdminBadge>
							</label>
							<label className="flex items-center gap-2 text-sm text-foreground">
								<input
									type="checkbox"
									checked={isPinned}
									onChange={(e) => setIsPinned(e.target.checked)}
									className="h-4 w-4 rounded border-border accent-accent"
								/>
								<span className="font-medium">Ghim nổi bật</span>
								{isPinned ? <AdminBadge tone="accent">PINNED</AdminBadge> : null}
							</label>
							<label className="flex items-center gap-2 text-sm text-foreground">
								<input
									type="checkbox"
									checked={isFeatured}
									onChange={(e) => setIsFeatured(e.target.checked)}
									className="h-4 w-4 rounded border-border accent-accent"
								/>
								<span className="font-medium">Editor’s choice</span>
							</label>
						</div>
					</div>
				</section>

				<section className={styles.card} aria-label="Nội dung bài viết">
					<header className={styles.cardHeader}>
						<h2 className={styles.cardTitle}>Nội dung bài viết</h2>
						<span className="text-xs text-muted tabular-nums">
							{wordCount.toLocaleString('vi-VN')} từ · ~{Math.max(1, Math.round(wordCount / 200))}{' '}
							phút đọc
						</span>
					</header>
					<div className="p-5">
						<DualLanguageEditor
							contentVi={content}
							contentEn={contentEn}
							onChangeVi={setContent}
							onChangeEn={setContentEn}
							onImageUpload={uploadImage}
							placeholderVi="Nội dung tiếng Việt..."
							placeholderEn="English content..."
						/>
						<div className="mt-3 flex flex-wrap items-center gap-4 border-t border-border pt-3 text-xs text-muted tabular-nums">
							<span>{wordCount.toLocaleString('vi-VN')} từ</span>
							<span>{charCount.toLocaleString('vi-VN')} ký tự</span>
							<span>~{Math.max(1, Math.round(wordCount / 200))} phút đọc</span>
							{isDirty ? (
								<span className="text-warning">Có thay đổi chưa lưu</span>
							) : saveState.status === 'saved' ? (
								<span className="text-success">Đã lưu</span>
							) : null}
							<span className="ml-auto">
								<kbd className="rounded border border-border bg-surface-secondary px-1.5 py-0.5 font-mono text-xs text-foreground">
									⌘S
								</kbd>{' '}
								lưu nhanh
							</span>
						</div>
					</div>
				</section>
			</div>
		</div>
	);
}
