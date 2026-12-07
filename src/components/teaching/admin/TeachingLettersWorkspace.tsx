'use client';

import { useRouter } from 'next/navigation';
import { useId, useMemo, useState } from 'react';

import RecallRichTextEditor from '@/components/active-recall/RecallRichTextEditor';
import { useAdminConfirm } from '@/components/admin/useAdminConfirm';
import { McIcon } from '@/components/myclass/ui';
import {
	StudioButton,
	StudioField,
	StudioInput,
	StudioTextarea,
} from '@/components/myclass/admin/studio';
import { teachingApi, AdminApiError } from '@/components/teaching/admin/api';
import { TeachingAppHeader } from '@/components/teaching/admin/TeachingAppHeader';
import { TeachingQuickMenu } from '@/components/teaching/admin/TeachingQuickMenu';
import { TeachingEmpty } from '@/components/teaching/ui/TeachingElements';
import { Toast } from '@/components/ui/Dialog';
import { routes } from '@/config/routes';
import { youtubeVideoId } from '@/features/active-recall/letters/music';
import type {
	AdminRecallLetter,
	AdminRecallLetterBoard,
	RecallLetterStatus,
} from '@/features/active-recall/letters/types';

type Draft = {
	title: string;
	bodyHtml: string;
	signature: string;
	postscript: string;
	musicUrl: string;
	audience: 'course' | 'classes';
	classIds: string[];
};

const dateFormat = new Intl.DateTimeFormat('vi-VN', {
	day: 'numeric',
	month: 'numeric',
	year: 'numeric',
});

function emptyDraft(signature: string): Draft {
	return {
		title: '',
		bodyHtml: '',
		signature,
		postscript: '',
		musicUrl: '',
		audience: 'course',
		classIds: [],
	};
}

function errorText(reason: unknown) {
	if (reason instanceof AdminApiError || reason instanceof Error) return reason.message;
	return 'Không thực hiện được thao tác';
}

function statusText(letter: AdminRecallLetter) {
	if (letter.status === 'PUBLISHED')
		return `Đã gửi${letter.publishedAt ? ` ${dateFormat.format(new Date(letter.publishedAt))}` : ''}`;
	if (letter.status === 'ARCHIVED') return 'Đã thu hồi';
	return 'Bản nháp';
}

export function TeachingLettersWorkspace({
	course,
	board,
}: {
	course: { id: string; courseCode: string; courseName: string; archived: boolean };
	board: AdminRecallLetterBoard;
}) {
	const router = useRouter();
	const { confirm, dialog } = useAdminConfirm();
	const bodyLabelId = useId();
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const [toast, setToast] = useState('');
	const [editing, setEditing] = useState<AdminRecallLetter | 'new' | null>(null);
	const lastSignature = board.letters.find((letter) => letter.signature)?.signature ?? '';
	const [draft, setDraft] = useState<Draft>(() => emptyDraft(lastSignature));
	const classLabel = useMemo(
		() => new Map(board.classes.map((item) => [item.id, item.label])),
		[board.classes],
	);
	const sentCount = board.letters.filter((letter) => letter.status === 'PUBLISHED').length;
	const editingPublished = editing !== null && editing !== 'new' && editing.status === 'PUBLISHED';
	const musicError =
		draft.musicUrl.trim() && !youtubeVideoId(draft.musicUrl) ? 'Cần là link YouTube.' : null;
	const canSave =
		!musicError &&
		draft.title.trim().length > 0 &&
		draft.bodyHtml.replace(/<[^>]+>/g, '').trim().length > 0 &&
		(draft.audience === 'course' || draft.classIds.length > 0);

	function audienceText(letter: AdminRecallLetter) {
		if (!letter.classIds.length) return 'Cả môn';
		return letter.classIds.map((id) => classLabel.get(id) ?? 'Lớp đã xoá').join(', ');
	}

	/** "Đã mở: 42 máy" with the split by class page; nothing for drafts never sent. */
	function opensText(letter: AdminRecallLetter) {
		const { total, beforeTracking, byClass } = letter.opens;
		if (!total) return letter.status === 'DRAFT' ? '' : 'Chưa ai mở';
		const parts = [...byClass]
			.sort((a, b) => b.count - a.count)
			.map(
				(item) =>
					`${item.classId ? (classLabel.get(item.classId) ?? 'Lớp đã xoá') : 'Trang môn'}: ${item.count}`,
			);
		const earlier = beforeTracking ? ` (${beforeTracking} máy đọc trước khi đếm)` : '';
		return `Đã mở: ${total} máy${earlier} · ${parts.join(' · ')}`;
	}

	function startNew() {
		setError('');
		setDraft(emptyDraft(lastSignature));
		setEditing('new');
	}

	function startEdit(letter: AdminRecallLetter) {
		setError('');
		setDraft({
			title: letter.title,
			bodyHtml: letter.bodyHtml,
			signature: letter.signature,
			postscript: letter.postscript,
			musicUrl: letter.musicUrl,
			audience: letter.classIds.length ? 'classes' : 'course',
			classIds: letter.classIds,
		});
		setEditing(letter);
	}

	async function run(action: () => Promise<void>, done?: string) {
		setBusy(true);
		setError('');
		try {
			await action();
			if (done) setToast(done);
			router.refresh();
		} catch (reason) {
			setError(errorText(reason));
		} finally {
			setBusy(false);
		}
	}

	async function save(status: 'DRAFT' | 'PUBLISHED') {
		if (!editing) return;
		const payload = {
			title: draft.title,
			bodyHtml: draft.bodyHtml,
			signature: draft.signature,
			postscript: draft.postscript,
			musicUrl: draft.musicUrl,
			classIds: draft.audience === 'classes' ? draft.classIds : [],
			status,
		};
		if (status === 'PUBLISHED' && !editingPublished) {
			const ok = await confirm({
				title: 'Gửi thư',
				description:
					draft.audience === 'course'
						? 'Học viên của cả môn sẽ thấy thư này ở trang Active Recall và tab Ôn tập của mọi lớp.'
						: `Học viên của ${draft.classIds.length} lớp đã chọn sẽ thấy thư này trong tab Ôn tập.`,
				confirmLabel: 'Gửi thư',
			});
			if (!ok) return;
		}
		await run(
			async () => {
				if (editing === 'new') {
					await teachingApi(`/api/admin/teaching/courses/${course.id}/letters`, {
						method: 'POST',
						body: JSON.stringify(payload),
					});
				} else {
					await teachingApi(`/api/admin/teaching/courses/${course.id}/letters/${editing.id}`, {
						method: 'PATCH',
						body: JSON.stringify({ ...payload, expectedUpdatedAt: editing.updatedAt }),
					});
				}
				setEditing(null);
			},
			status === 'PUBLISHED' ? 'Đã gửi thư.' : 'Đã lưu bản nháp.',
		);
	}

	async function setStatus(letter: AdminRecallLetter, status: RecallLetterStatus) {
		if (status === 'ARCHIVED') {
			const ok = await confirm({
				title: 'Thu hồi thư',
				description: 'Học viên sẽ không còn thấy thư này. Bạn có thể gửi lại sau.',
				confirmLabel: 'Thu hồi',
				tone: 'danger',
			});
			if (!ok) return;
		}
		await run(
			async () => {
				await teachingApi(`/api/admin/teaching/courses/${course.id}/letters/${letter.id}`, {
					method: 'PATCH',
					body: JSON.stringify({ status }),
				});
			},
			status === 'ARCHIVED' ? 'Đã thu hồi thư.' : 'Đã gửi thư.',
		);
	}

	async function remove(letter: AdminRecallLetter) {
		const ok = await confirm({
			title: 'Xóa thư',
			description: `Xóa vĩnh viễn “${letter.title}”? Thao tác này không thể hoàn tác.`,
			confirmLabel: 'Xóa vĩnh viễn',
			tone: 'danger',
			confirmDelaySeconds: 2,
		});
		if (!ok) return;
		await run(async () => {
			await teachingApi(`/api/admin/teaching/courses/${course.id}/letters/${letter.id}`, {
				method: 'DELETE',
			});
			if (editing !== 'new' && editing?.id === letter.id) setEditing(null);
		}, 'Đã xóa thư.');
	}

	function toggleClass(id: string) {
		setDraft((current) => ({
			...current,
			classIds: current.classIds.includes(id)
				? current.classIds.filter((item) => item !== id)
				: [...current.classIds, id],
		}));
	}

	return (
		<div className="py-6 sm:py-8">
			<TeachingAppHeader
				backHref={routes.mySpaceTeachingCourseTab(course.id, 'recall')}
				backLabel="Active Recall"
				eyebrow={`Teaching · ${course.courseCode}`}
				title={`Thư · ${course.courseName}`}
				description={`${board.letters.length} thư · ${sentCount} đang hiện cho học viên`}
				actions={
					course.archived || editing ? null : (
						<button type="button" className="teaching-primary-action" onClick={startNew}>
							Viết thư
						</button>
					)
				}
			/>

			<div className="mt-6 grid gap-6">
				{error ? (
					<p role="alert" className="text-sm font-semibold text-error">
						{error}
					</p>
				) : null}

				{editing ? (
					<form
						aria-label={editing === 'new' ? 'Viết thư mới' : 'Sửa thư'}
						className="mc-surface grid gap-4 p-4 sm:p-5"
						onSubmit={(event) => {
							event.preventDefault();
							void save('PUBLISHED');
						}}
					>
						<div>
							<h2 className="font-semibold text-ink">
								{editing === 'new' ? 'Viết thư mới' : 'Sửa thư'}
							</h2>
							<p className="mt-1 text-sm text-ink-secondary">
								Học viên thấy biểu tượng bức thư ở Active Recall, bấm vào để đọc và có thể mở lại
								bất cứ lúc nào.
							</p>
						</div>

						<StudioField label="Tiêu đề">
							<StudioInput
								required
								maxLength={160}
								value={draft.title}
								placeholder="Ví dụ: Trước buổi kiểm tra giữa kỳ"
								onChange={(event) =>
									setDraft((current) => ({ ...current, title: event.target.value }))
								}
							/>
						</StudioField>

						<fieldset className="grid gap-2">
							<legend className="text-sm font-semibold text-ink">Gửi tới</legend>
							<div className="teaching-segmented w-fit" role="radiogroup" aria-label="Gửi tới">
								{(
									[
										['course', 'Cả môn'],
										['classes', 'Chọn lớp'],
									] as const
								).map(([id, label]) => (
									<button
										key={id}
										type="button"
										role="radio"
										aria-checked={draft.audience === id}
										data-active={draft.audience === id}
										className="mc-button"
										onClick={() => setDraft((current) => ({ ...current, audience: id }))}
									>
										{label}
									</button>
								))}
							</div>
							{draft.audience === 'course' ? (
								<p className="mc-meta">
									Hiện ở trang Active Recall của môn và tab Ôn tập của mọi lớp thuộc môn.
								</p>
							) : board.classes.length ? (
								<div className="grid gap-1 sm:grid-cols-2">
									{board.classes.map((item) => (
										<label
											key={item.id}
											className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-[var(--mc-r-sm)] border border-mc-rule bg-paper px-3 text-sm text-ink hover:bg-surface-hover"
										>
											<input
												type="checkbox"
												className="h-4 w-4 accent-[var(--accent)]"
												checked={draft.classIds.includes(item.id)}
												onChange={() => toggleClass(item.id)}
											/>
											<span className="min-w-0 flex-1 truncate font-semibold">{item.label}</span>
											<span className="mc-meta shrink-0">{item.term}</span>
										</label>
									))}
								</div>
							) : (
								<p className="mc-meta">Môn này chưa có lớp nào.</p>
							)}
						</fieldset>

						<div className="grid gap-1.5">
							<p id={bodyLabelId} className="text-sm font-semibold text-ink">
								Nội dung
							</p>
							<RecallRichTextEditor
								value={draft.bodyHtml}
								onChange={(html) => setDraft((current) => ({ ...current, bodyHtml: html }))}
								labelledBy={bodyLabelId}
								placeholder="Viết điều bạn muốn nhắn tới học viên…"
								disabled={busy}
							/>
						</div>

						<div className="grid gap-4 sm:grid-cols-2">
							<StudioField
								label="Ký tên"
								hint="Xuống dòng được, ví dụ: Người chấm điểm hơi gắt, rồi Thầy Khánh."
							>
								<StudioTextarea
									rows={2}
									maxLength={200}
									value={draft.signature}
									onChange={(event) =>
										setDraft((current) => ({ ...current, signature: event.target.value }))
									}
								/>
							</StudioField>
							<StudioField label="Tái bút" hint="Không bắt buộc. Hiện nhỏ, nghiêng, dưới chữ ký.">
								<StudioTextarea
									rows={2}
									maxLength={1000}
									value={draft.postscript}
									onChange={(event) =>
										setDraft((current) => ({ ...current, postscript: event.target.value }))
									}
								/>
							</StudioField>
						</div>

						<StudioField
							label="Nhạc nền"
							hint="Không bắt buộc. Dán link YouTube; nhạc tự phát khi học viên mở thư và dừng khi đóng."
							error={musicError}
						>
							<StudioInput
								type="url"
								inputMode="url"
								value={draft.musicUrl}
								placeholder="https://www.youtube.com/watch?v=…"
								onChange={(event) =>
									setDraft((current) => ({ ...current, musicUrl: event.target.value }))
								}
							/>
						</StudioField>

						<div className="flex flex-wrap justify-end gap-2 border-t border-border/70 pt-4">
							<StudioButton variant="quiet" disabled={busy} onClick={() => setEditing(null)}>
								Huỷ
							</StudioButton>
							<StudioButton
								variant="secondary"
								disabled={busy || !canSave}
								onClick={() => void save('DRAFT')}
							>
								{editingPublished ? 'Chuyển về nháp' : 'Lưu nháp'}
							</StudioButton>
							<StudioButton type="submit" disabled={busy || !canSave}>
								<McIcon name="mail" size={16} />
								{busy ? 'Đang lưu…' : editingPublished ? 'Cập nhật thư' : 'Gửi thư'}
							</StudioButton>
						</div>
					</form>
				) : null}

				<section aria-label="Danh sách thư" className="mc-surface overflow-hidden">
					{board.letters.length ? (
						board.letters.map((letter) => (
							<div
								key={letter.id}
								className="flex items-center gap-2 border-b border-border/70 transition-colors last:border-b-0 hover:bg-surface-hover/65"
							>
								<button
									type="button"
									className="min-w-0 flex-1 px-4 py-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
									onClick={() => startEdit(letter)}
									disabled={busy || course.archived}
								>
									<p className="flex items-center gap-2 truncate text-sm font-semibold text-ink">
										{letter.status === 'DRAFT' ? (
											<span
												aria-hidden="true"
												className="h-1.5 w-1.5 shrink-0 rounded-full bg-warning"
											/>
										) : null}
										<span className="truncate">{letter.title}</span>
									</p>
									<p className="mt-1 truncate text-xs text-ink-secondary">
										{statusText(letter)} · {audienceText(letter)}
									</p>
									{opensText(letter) ? (
										<p
											className="mt-0.5 text-xs text-ink-tertiary"
											data-testid="recall-letter-opens"
										>
											{opensText(letter)}
										</p>
									) : null}
								</button>
								<div className="shrink-0 pr-2">
									<TeachingQuickMenu
										label={`Thao tác thư ${letter.title}`}
										disabled={busy || course.archived}
										items={[
											{ id: 'edit', label: 'Sửa thư', onSelect: () => startEdit(letter) },
											letter.status === 'PUBLISHED'
												? {
														id: 'archive',
														label: 'Thu hồi',
														onSelect: () => void setStatus(letter, 'ARCHIVED'),
													}
												: {
														id: 'publish',
														label: letter.status === 'ARCHIVED' ? 'Gửi lại' : 'Gửi thư',
														onSelect: () => void setStatus(letter, 'PUBLISHED'),
													},
											{
												id: 'delete',
												label: 'Xóa vĩnh viễn',
												tone: 'danger',
												onSelect: () => void remove(letter),
											},
										]}
									/>
								</div>
							</div>
						))
					) : (
						<TeachingEmpty
							icon="recall"
							title="Chưa có thư"
							description="Viết thư đầu tiên để nhắn nhủ học viên của môn hoặc từng lớp."
						/>
					)}
				</section>
			</div>

			<Toast message={toast} visible={Boolean(toast)} onDismiss={() => setToast('')} />
			{dialog}
		</div>
	);
}
