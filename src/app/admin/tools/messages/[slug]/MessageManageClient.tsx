'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';

import { AdminButton } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { useAdminConfirm } from '@/components/admin/useAdminConfirm';
import { adminFetch } from '@/lib/admin/client';
import MusicTrackSelect from '@/components/messages/MusicTrackSelect';
import QrCodePanel from '@/components/messages/QrCodePanel';
import ThumbnailUpload from '@/components/forms/ThumbnailUpload';
import { routes } from '@/config/routes';
import { DEFAULT_DISPLAY_FONT } from '@/config/message';
import type { MessageDetailDTO } from '@/types/message';

const MessageEditorWithFont = dynamic(() => import('@/components/messages/MessageEditorWithFont'), {
	ssr: false,
});

interface MessageManageClientProps {
	message: MessageDetailDTO;
	publicUrl: string;
}

async function uploadImage(file: File): Promise<string> {
	const fd = new FormData();
	fd.append('file', file);
	const data = await adminFetch<{ url?: string }>('/api/messages/upload', {
		method: 'POST',
		body: fd,
	});
	if (!data?.url) {
		throw new Error('Upload failed');
	}
	return data.url;
}

export default function MessageManageClient({ message, publicUrl }: MessageManageClientProps) {
	const router = useRouter();
	const { confirm, dialog } = useAdminConfirm();
	const [title, setTitle] = useState(message.title);
	const [recipientName, setRecipientName] = useState(message.recipientName);
	const [displayFont, setDisplayFont] = useState(message.displayFont ?? DEFAULT_DISPLAY_FONT);
	const [content, setContent] = useState(message.content);
	const [coverImageUrl, setCoverImageUrl] = useState(message.coverImageUrl ?? '');
	const [musicTrack, setMusicTrack] = useState(message.musicTrack ?? '');
	const [usePassword, setUsePassword] = useState(message.hasPassword);
	const [password, setPassword] = useState('');
	const [expiresAt, setExpiresAt] = useState(
		message.expiresAt ? message.expiresAt.slice(0, 10) : '',
	);
	const [isPublished, setIsPublished] = useState(message.isPublished);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState('');
	const [showEdit, setShowEdit] = useState(false);

	const onSave = useCallback(async () => {
		if (usePassword && password && !/^\d{8}$/.test(password)) {
			setError('Mật khẩu mới phải gồm đúng 8 chữ số');
			return;
		}

		setSaving(true);
		setError('');
		try {
			const body: Record<string, unknown> = {
				title,
				recipientName,
				displayFont,
				content,
				coverImageUrl: coverImageUrl || null,
				musicTrack: musicTrack || null,
				isPublished,
				expiresAt: expiresAt || null,
			};

			if (!usePassword) {
				body.password = null;
			} else if (password) {
				body.password = password;
			}

			await adminFetch(`/api/messages/${message.slug}`, {
				method: 'PUT',
				body: JSON.stringify(body),
			});
			setShowEdit(false);
			setPassword('');
			router.refresh();
		} catch (e) {
			setError(e instanceof Error ? e.message : 'Lỗi không xác định');
		} finally {
			setSaving(false);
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
		message.slug,
		router,
	]);

	const onDelete = async () => {
		const ok = await confirm({
			title: 'Xóa lời nhắn',
			description: 'Xóa lời nhắn này? Hành động không thể hoàn tác.',
			confirmLabel: 'Xóa',
		});
		if (!ok) return;
		await adminFetch(`/api/messages/${message.slug}`, { method: 'DELETE' });
		router.push(routes.admin.messages);
	};

	return (
		<>
			<div className={`max-w-4xl ${styles.stack}`}>
				<section className={styles.card} aria-label="Mã QR chia sẻ">
					<header className={styles.cardHeader}>
						<h2 className={styles.cardTitle}>Mã QR chia sẻ</h2>
						<Link
							href={`/m/${message.slug}`}
							target="_blank"
							className="text-xs font-medium text-accent hover:underline"
						>
							Xem trước như người nhận ↗
						</Link>
					</header>
					<div className="p-5">
						<QrCodePanel url={publicUrl} title={`message-${message.slug}`} />
					</div>
				</section>

				<section className={styles.card} aria-label="Chỉnh sửa lời nhắn">
					<header className={styles.cardHeader}>
						<h2 className={styles.cardTitle}>Chỉnh sửa lời nhắn</h2>
						<AdminButton
							type="button"
							tone="secondary"
							size="sm"
							onClick={() => setShowEdit((v) => !v)}
						>
							{showEdit ? 'Đóng' : 'Mở chỉnh sửa'}
						</AdminButton>
					</header>
					{showEdit ? (
						<div className={`p-5 ${styles.stack}`}>
							{error ? (
								<div className={styles.feedback} data-error="true" role="alert">
									{error}
								</div>
							) : null}

							<div className="grid gap-4 sm:grid-cols-2">
								<label className={styles.field}>
									<span>Tên người nhận</span>
									<input
										type="text"
										value={recipientName}
										onChange={(e) => setRecipientName(e.target.value)}
										className={styles.control}
									/>
								</label>
								<label className={styles.field}>
									<span>Tiêu đề lời nhắn</span>
									<input
										type="text"
										value={title}
										onChange={(e) => setTitle(e.target.value)}
										className={`${styles.control} font-medium`}
									/>
								</label>
							</div>

							<ThumbnailUpload
								value={coverImageUrl}
								onChange={setCoverImageUrl}
								uploadEndpoint="/api/messages/upload"
							/>

							<MessageEditorWithFont
								content={content}
								onChange={setContent}
								onImageUpload={uploadImage}
								displayFont={displayFont}
								onFontChange={setDisplayFont}
								placeholder="Viết lời nhắn..."
							/>

							<MusicTrackSelect value={musicTrack} onChange={setMusicTrack} />

							<div className="grid gap-4 sm:grid-cols-2">
								<label className={styles.field}>
									<span>Ngày hết hạn</span>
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
									<span>Xuất bản</span>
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
										placeholder={
											message.hasPassword ? 'Nhập mã mới (để trống = giữ mã cũ)' : '12345678'
										}
										className={`${styles.control} mt-3 max-w-xs text-center font-mono text-base font-semibold tracking-[0.25em]`}
									/>
								) : null}
							</div>

							<div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
								<AdminButton
									type="button"
									tone="primary"
									onClick={() => void onSave()}
									disabled={saving}
								>
									{saving ? 'Đang lưu…' : 'Lưu thay đổi'}
								</AdminButton>
								<AdminButton
									type="button"
									tone="danger"
									size="sm"
									onClick={() => void onDelete()}
									className="ml-auto"
								>
									Xóa lời nhắn
								</AdminButton>
							</div>
						</div>
					) : null}
				</section>
			</div>
			{dialog}
		</>
	);
}
