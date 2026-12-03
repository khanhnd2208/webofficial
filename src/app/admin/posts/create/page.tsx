'use client';

import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminBadge, AdminButton, AdminCard, AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { Icon } from '@/components/ui/Icon';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import TagInput from '@/components/forms/TagInput';
import ThumbnailUpload from '@/components/forms/ThumbnailUpload';
import DualLanguageEditor from '@/components/forms/DualLanguageEditor';
import { POST_CATEGORIES } from '@/config/post';
import { slugify } from '@/utils/slugify';
import { adminFetch } from '@/lib/admin/client';

const DRAFT_KEY = 'blog-draft-create-v2';

type SaveState =
	| { status: 'idle' }
	| { status: 'saving' }
	| { status: 'saved'; slug: string }
	| { status: 'error'; message: string };

interface DraftData {
	title: string;
	slug: string;
	summary: string;
	category: string;
	tags: string[];
	thumbnailUrl: string;
	chapterNumber: string;
	isPinned: boolean;
	isPublished: boolean;
	content: string;
	contentEn: string;
	savedAt: number;
}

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

export default function CreatePostPage() {
	const [title, setTitle] = useState('');
	const [slug, setSlug] = useState('');
	const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
	const [summary, setSummary] = useState('');
	const [category, setCategory] = useState('Uncategorized');
	const [tags, setTags] = useState<string[]>([]);
	const [tagSuggestions, setTagSuggestions] = useState<string[]>([]);
	const [thumbnailUrl, setThumbnailUrl] = useState('');
	const [chapterNumber, setChapterNumber] = useState('');
	const [isPinned, setIsPinned] = useState(false);
	const [isPublished, setIsPublished] = useState(false);
	const [content, setContent] = useState('');
	const [contentEn, setContentEn] = useState('');
	const [saveState, setSaveState] = useState<SaveState>({ status: 'idle' });
	const [draftRestored, setDraftRestored] = useState(false);

	const isSavingRef = useRef(false);

	// Word & character count from HTML content
	const plainText = useMemo(() => htmlToPlainText(content), [content]);
	const wordCount = useMemo(() => plainText.split(/\s+/).filter(Boolean).length, [plainText]);
	const charCount = useMemo(() => plainText.length, [plainText]);

	// ─── Restore draft from localStorage on mount ───
	useEffect(() => {
		try {
			const raw = localStorage.getItem(DRAFT_KEY);
			if (!raw) return;
			const draft = JSON.parse(raw) as DraftData;
			if (Date.now() - draft.savedAt > 7 * 24 * 60 * 60 * 1000) {
				localStorage.removeItem(DRAFT_KEY);
				return;
			}
			setTitle(draft.title || '');
			setSlug(draft.slug || '');
			setSummary(draft.summary || '');
			setCategory(draft.category || 'Uncategorized');
			setTags(draft.tags || []);
			setThumbnailUrl(draft.thumbnailUrl || '');
			setChapterNumber(draft.chapterNumber || '');
			setIsPinned(draft.isPinned || false);
			setIsPublished(draft.isPublished || false);
			setContent(draft.content || '');
			setContentEn(draft.contentEn || '');
			if (draft.slug) setSlugManuallyEdited(true);
			setDraftRestored(true);
		} catch {
			/* ignore */
		}
	}, []);

	// ─── Auto-save draft to localStorage every 5s ───
	useEffect(() => {
		if (saveState.status === 'saved') return;
		const timer = setTimeout(() => {
			if (!title.trim() && plainText.length < 20) return;
			const draft: DraftData = {
				title,
				slug,
				summary,
				category,
				tags,
				thumbnailUrl,
				chapterNumber,
				isPinned,
				isPublished,
				content,
				contentEn,
				savedAt: Date.now(),
			};
			try {
				localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
			} catch {
				/* storage full */
			}
		}, 5000);
		return () => clearTimeout(timer);
	}, [
		title,
		slug,
		summary,
		category,
		tags,
		thumbnailUrl,
		chapterNumber,
		isPinned,
		isPublished,
		content,
		contentEn,
		plainText,
		saveState.status,
	]);

	// ─── Unsaved changes warning ───
	const hasContent = title.trim().length > 0 || plainText.length > 10;
	useEffect(() => {
		if (!hasContent || saveState.status === 'saved') return;
		function onBeforeUnload(e: BeforeUnloadEvent) {
			e.preventDefault();
		}
		window.addEventListener('beforeunload', onBeforeUnload);
		return () => window.removeEventListener('beforeunload', onBeforeUnload);
	}, [hasContent, saveState.status]);

	// ─── Save handler ───
	const onSave = useCallback(async () => {
		if (isSavingRef.current) return;
		isSavingRef.current = true;
		setSaveState({ status: 'saving' });
		try {
			const created = await adminFetch<{ slug?: string }>('/api/posts', {
				method: 'POST',
				body: JSON.stringify({
					title,
					slug,
					summary,
					content,
					contentEn,
					category,
					tags,
					contentFormat: 'html',
					thumbnailUrl: thumbnailUrl || undefined,
					chapterNumber: chapterNumber ? Number(chapterNumber) : undefined,
					isPinned,
					isPublished,
				}),
			});
			const createdSlug = created?.slug || slug;
			setSaveState({ status: 'saved', slug: createdSlug });
			try {
				localStorage.removeItem(DRAFT_KEY);
			} catch {
				/* ignore */
			}
		} catch (e) {
			const message = e instanceof Error ? e.message : 'Unknown error';
			setSaveState({ status: 'error', message });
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
		thumbnailUrl,
		chapterNumber,
		isPinned,
		isPublished,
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

	function clearDraft() {
		try {
			localStorage.removeItem(DRAFT_KEY);
		} catch {
			/* ignore */
		}
		setTitle('');
		setSlug('');
		setSlugManuallyEdited(false);
		setSummary('');
		setCategory('Uncategorized');
		setTags([]);
		setThumbnailUrl('');
		setChapterNumber('');
		setIsPinned(false);
		setIsPublished(false);
		setContent('');
		setContentEn('');
		setSaveState({ status: 'idle' });
		setDraftRestored(false);
	}

	return (
		<div className={`${styles.page} ${styles.wide}`}>
			<AdminPageHeader
				breadcrumbs={[{ label: 'Bài viết', href: '/admin/posts' }]}
				title="Viết bài mới"
				badge={
					<AdminBadge tone={isPublished ? 'success' : 'warning'} dot>
						{isPublished ? 'Xuất bản ngay' : 'Bản nháp'}
					</AdminBadge>
				}
				description="Soạn thảo song ngữ WYSIWYG — tự động lưu nháp mỗi 5 giây."
				actions={
					<>
						<AdminLink href="/admin/posts" icon="back" tone="quiet" size="sm">
							Danh sách
						</AdminLink>
						<AdminButton
							type="button"
							tone="primary"
							size="sm"
							onClick={() => void onSave()}
							disabled={saveState.status === 'saving' || saveState.status === 'saved'}
						>
							{saveState.status === 'saving'
								? 'Đang lưu…'
								: saveState.status === 'saved'
									? 'Đã lưu'
									: 'Lưu bài'}
						</AdminButton>
					</>
				}
			/>

			<div className={styles.stack}>
				{draftRestored && saveState.status === 'idle' ? (
					<div className="flex flex-wrap items-center gap-3 rounded-lg border border-warning-border bg-warning-subtle px-4 py-2.5 text-sm text-foreground">
						<Icon name="note" className="h-4 w-4 shrink-0 text-warning" />
						<span>Đã khôi phục bản nháp tự động từ trình duyệt.</span>
						<button
							type="button"
							onClick={clearDraft}
							className="ml-auto text-xs font-medium text-warning underline underline-offset-2 hover:text-foreground"
						>
							Xóa nháp, viết mới
						</button>
					</div>
				) : null}

				{saveState.status === 'error' ? (
					<div className={styles.feedback} data-error="true" role="alert">
						{saveState.message}
					</div>
				) : null}

				{saveState.status === 'saved' ? (
					<div className={`${styles.feedback} flex flex-wrap items-center gap-3`} role="status">
						<span>Đã lưu bài viết thành công.</span>
						<Link className="font-medium underline underline-offset-2" href="/admin/posts">
							Về danh sách
						</Link>
						<Link
							className="font-medium underline underline-offset-2"
							href={`/trai-nghiem/${saveState.slug}`}
							target="_blank"
						>
							Xem bài viết ↗
						</Link>
						<button
							type="button"
							onClick={clearDraft}
							className="ml-auto text-xs font-medium underline underline-offset-2"
						>
							Viết bài mới
						</button>
					</div>
				) : null}

				<AdminCard title="Thông tin bài viết">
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
							<span>Chủ đề</span>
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
								<span className="font-medium">Xuất bản ngay</span>
								<span className="text-xs text-muted">(Bỏ chọn để lưu nháp)</span>
							</label>
							<label className="flex items-center gap-2 text-sm text-foreground">
								<input
									type="checkbox"
									checked={isPinned}
									onChange={(e) => setIsPinned(e.target.checked)}
									className="h-4 w-4 rounded border-border accent-accent"
								/>
								<span className="font-medium">Ghim nổi bật</span>
								<span className="text-xs text-muted">(Hiển thị ưu tiên trên trang chủ)</span>
							</label>
						</div>
					</div>
				</AdminCard>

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
							placeholderVi="Bắt đầu viết bài tiếng Việt..."
							placeholderEn="Start writing in English..."
						/>
						<div className="mt-3 flex flex-wrap items-center gap-4 border-t border-border pt-3 text-xs text-muted tabular-nums">
							<span>{wordCount.toLocaleString('vi-VN')} từ</span>
							<span>{charCount.toLocaleString('vi-VN')} ký tự</span>
							<span>~{Math.max(1, Math.round(wordCount / 200))} phút đọc</span>
							<span className="ml-auto">
								<kbd className="rounded border border-border bg-surface-secondary px-1.5 py-0.5 font-mono text-xs text-foreground">
									⌘S
								</kbd>{' '}
								lưu nhanh · Tự động lưu nháp mỗi 5 giây
							</span>
						</div>
					</div>
				</section>
			</div>
		</div>
	);
}
