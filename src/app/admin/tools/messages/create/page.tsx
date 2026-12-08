'use client';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminButton, AdminCard, AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import MusicTrackSelect from '@/components/messages/MusicTrackSelect';
import ThumbnailUpload from '@/components/forms/ThumbnailUpload';
import { routes } from '@/config/routes';
import { DEFAULT_DISPLAY_FONT } from '@/config/message';
import { adminFetch } from '@/lib/admin/client';

const MessageEditorWithFont = dynamic(() => import('@/components/messages/MessageEditorWithFont'), {
	ssr: false,
});

const DRAFT_KEY = 'message-draft-create-v3';

type SaveState =
	| { status: 'idle' }
	| { status: 'saving' }
	| { status: 'saved'; slug: string }
	| { status: 'error'; message: string };

interface DraftData {
	title: string;
	recipientName: string;
	displayFont: string;
	content: string;
	coverImageUrl: string;
	musicTrack: string;
	usePassword: boolean;
	expiresAt: string;
	isPublished: boolean;
	savedAt: number;
}

function htmlToPlainText(html: string): string {
	return html
		.replace(/<[^>]*>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

async function uploadImage(file: File): Promise<string> {
	const fd = new FormData();
	fd.append('file', file);
	const data = await adminFetch<{ url?: string }>('/api/messages/upload', {
		method: 'POST',
		body: fd,
	});
	if (!data?.url) throw new Error('Upload failed');
	return data.url;
}

export default function CreateMessagePage() {
	const router = useRouter();
	const [title, setTitle] = useState('');
	const [recipientName, setRecipientName] = useState('');
	const [displayFont, setDisplayFont] = useState(DEFAULT_DISPLAY_FONT);
	const [content, setContent] = useState('');
	const [coverImageUrl, setCoverImageUrl] = useState('');
	const [musicTrack, setMusicTrack] = useState('');
	const [usePassword, setUsePassword] = useState(false);
	const [password, setPassword] = useState('');
	const [expiresAt, setExpiresAt] = useState('');
	const [isPublished, setIsPublished] = useState(true);
	const [saveState, setSaveState] = useState<SaveState>({ status: 'idle' });
	const [draftRestored, setDraftRestored] = useState(false);
	const isSavingRef = useRef(false);

	const plainText = useMemo(() => htmlToPlainText(content), [content]);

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
			setRecipientName(draft.recipientName || '');
			setDisplayFont(draft.displayFont || DEFAULT_DISPLAY_FONT);
			setContent(draft.content || '');
			setCoverImageUrl(draft.coverImageUrl || '');
			setMusicTrack(draft.musicTrack || '');
			setUsePassword(draft.usePassword || false);
			setExpiresAt(draft.expiresAt || '');
			setIsPublished(draft.isPublished ?? true);
			setDraftRestored(true);
		} catch {
			/* ignore */
		}
	}, []);

	useEffect(() => {
		if (saveState.status === 'saved') return;
		const timer = setTimeout(() => {
			if (!title.trim() && plainText.length < 10) return;
			const draft: DraftData = {
				title,
				recipientName,
				displayFont,
				content,
				coverImageUrl,
				musicTrack,
				usePassword,
				expiresAt,
				isPublished,
				savedAt: Date.now(),
			};
			try {
				localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
			} catch {
				/* ignore */
			}
		}, 5000);
		return () => clearTimeout(timer);
	}, [
		title,
		recipientName,
		displayFont,
		content,
		coverImageUrl,
		musicTrack,
		usePassword,
		expiresAt,
		isPublished,
		plainText,
		saveState.status,
	]);

	const onSave = useCallback(async () => {
		if (isSavingRef.current) return;
		if (!title.trim()) {
			setSaveState({ status: 'error', message: 'Vui lòng nhập tiêu đề lời nhắn' });
			return;
		}
		if (!recipientName.trim()) {
			setSaveState({ status: 'error', message: 'Vui lòng nhập tên người nhận' });
			return;
		}
		if (!content.trim()) {
			setSaveState({ status: 'error', message: 'Vui lòng nhập nội dung' });
			return;
		}
		if (usePassword && !/^\d{8}$/.test(password)) {
			setSaveState({ status: 'error', message: 'Mật khẩu phải gồm đúng 8 chữ số' });
			return;
		}

		isSavingRef.current = true;
		setSaveState({ status: 'saving' });
		try {
			const created = await adminFetch<{ slug?: string }>('/api/messages', {
				method: 'POST',
				body: JSON.stringify({
					title,
					recipientName,
					displayFont,
					content,
					coverImageUrl: coverImageUrl || undefined,
					musicTrack: musicTrack || undefined,
					password: usePassword ? password : undefined,
					expiresAt: expiresAt || undefined,
					isPublished,
				}),
			});
			if (!created?.slug) {
				throw new Error('Không tạo được lời nhắn');
			}
			localStorage.removeItem(DRAFT_KEY);
			setSaveState({ status: 'saved', slug: created.slug });
			router.push(routes.admin.messageEdit(created.slug));
		} catch (e) {
			setSaveState({
				status: 'error',
				message: e instanceof Error ? e.message : 'Lỗi không xác định',
			});
		} finally {
			isSavingRef.current = false;
		}
	}, [
		title,
		recipientName,
		displayFont,
		content,
		coverImageUrl,
		musicTrack,
		usePassword,
		password,
		expiresAt,
		isPublished,
		router,
	]);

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

	return (
		<div className={styles.page}>
			<AdminPageHeader
				breadcrumbs={[
					{ label: 'Công cụ', href: routes.admin.tools },
					{ label: 'Lời nhắn QR', href: routes.admin.messages },
				]}
				title="Tạo lời nhắn mới"
				description="Soạn lời nhắn kèm nhạc nền, ảnh bìa và xuất mã QR chia sẻ."
				actions={
					<>
						<AdminLink href={routes.admin.messages} icon="back" tone="quiet" size="sm">
							Danh sách
						</AdminLink>
						<AdminButton
							type="button"
							tone="primary"
							size="sm"
							onClick={() => void onSave()}
							disabled={saveState.status === 'saving'}
						>
							{saveState.status === 'saving' ? 'Đang lưu…' : 'Lưu & tạo QR'}
						</AdminButton>
					</>
				}
			/>

			<div className={`max-w-4xl ${styles.stack}`}>
				{draftRestored ? (
					<div className={styles.feedback} role="status">
						Đã khôi phục bản nháp từ lần trước.
					</div>
				) : null}

				{saveState.status === 'error' ? (
					<div className={styles.feedback} data-error="true" role="alert">
						{saveState.message}
					</div>
				) : null}

				<AdminCard title="Thông tin lời nhắn">
					<div className={`p-5 ${styles.stack}`}>
						<div className="grid gap-4 sm:grid-cols-2">
							<label className={styles.field}>
								<span>Tên người nhận</span>
								<input
									type="text"
									value={recipientName}
									onChange={(e) => setRecipientName(e.target.value)}
									placeholder="Minh, Lan, ..."
									className={styles.control}
								/>
							</label>
							<label className={styles.field}>
								<span>Tiêu đề lời nhắn</span>
								<input
									type="text"
									value={title}
									onChange={(e) => setTitle(e.target.value)}
									placeholder="Gửi đến người thương..."
									className={`${styles.control} font-medium`}
								/>
							</label>
						</div>

						<ThumbnailUpload
							value={coverImageUrl}
							onChange={setCoverImageUrl}
							uploadEndpoint="/api/messages/upload"
						/>
					</div>
				</AdminCard>

				<AdminCard title="Nội dung & nhạc nền">
					<div className={`p-5 ${styles.stack}`}>
						<div className={styles.field}>
							<span>Nội dung lời nhắn</span>
							<MessageEditorWithFont
								content={content}
								onChange={setContent}
								onImageUpload={uploadImage}
								displayFont={displayFont}
								onFontChange={setDisplayFont}
								placeholder="Viết lời nhắn của bạn..."
							/>
						</div>
						<MusicTrackSelect value={musicTrack} onChange={setMusicTrack} />
					</div>
				</AdminCard>

				<AdminCard title="Phát hành & bảo mật">
					<div className={`p-5 ${styles.stack}`}>
						<div className="grid gap-4 sm:grid-cols-2">
							<label className={styles.field}>
								<span>Ngày hết hạn (tùy chọn)</span>
								<input
									type="date"
									value={expiresAt}
									onChange={(e) => setExpiresAt(e.target.value)}
									className={styles.control}
								/>
							</label>

							<label className="flex items-center gap-2.5 self-end rounded-lg border border-border bg-surface-secondary px-3 py-2 text-sm text-foreground">
								<input
									type="checkbox"
									checked={isPublished}
									onChange={(e) => setIsPublished(e.target.checked)}
									className="h-4 w-4 rounded border-border accent-accent"
								/>
								<span>Xuất bản ngay (cho phép quét QR)</span>
							</label>
						</div>

						<div className="rounded-lg border border-border bg-surface-secondary p-4">
							<label className="flex items-center gap-2.5 text-sm font-medium text-foreground">
								<input
									type="checkbox"
									checked={usePassword}
									onChange={(e) => setUsePassword(e.target.checked)}
									className="h-4 w-4 rounded border-border accent-accent"
								/>
								<span>Bảo vệ bằng mã 8 chữ số</span>
							</label>
							{usePassword ? (
								<input
									type="text"
									inputMode="numeric"
									maxLength={8}
									value={password}
									onChange={(e) => setPassword(e.target.value.replace(/\D/g, '').slice(0, 8))}
									placeholder="12345678"
									className={`${styles.control} mt-3 max-w-xs text-center font-mono text-base font-semibold tracking-[0.25em]`}
								/>
							) : null}
						</div>
					</div>
				</AdminCard>
			</div>
		</div>
	);
}
