'use client';

import { StudentClassIntro } from '../public/StudentClassIntro';

import { useRef, useState } from 'react';
import { useTeachingLeaveGuard } from './useTeachingLeaveGuard';
import Link from 'next/link';

import {
	StudioButton,
	StudioField,
	StudioInput,
	StudioTextarea,
} from '@/components/myclass/admin/studio';
import { McIcon } from '@/components/myclass/ui';
import { routes } from '@/config/routes';
import type { TeachingPublicPageConfig, TeachingClassRecord } from '@/features/teaching/types';

import { teachingApi } from './api';

type LinkDraft = {
	key: string;
	label: string;
	url: string;
	description: string;
};

function normalizeSlug(value: string) {
	return value
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-|-$/g, '')
		.slice(0, 80);
}

export function PublicPageEditor({
	initial,
	savedClass,
	hideTopBanner = false,
	onSaved,
}: {
	initial: TeachingPublicPageConfig;
	savedClass?: TeachingClassRecord;
	hideTopBanner?: boolean;
	onSaved?: (updated: TeachingPublicPageConfig) => void;
}) {
	const formRef = useRef<HTMLFormElement>(null);
	const [form, setForm] = useState({
		publicSlug: initial.class.publicSlug ?? '',
		publicTitle: initial.class.publicTitle || initial.class.courseName,
		publicSummary: initial.class.publicSummary,
		publicDescription: initial.class.publicDescription,
		publicAnnouncement: initial.class.publicAnnouncement,
	});
	const [savedSlug, setSavedSlug] = useState(initial.class.publicSlug ?? '');
	const [links, setLinks] = useState<LinkDraft[]>(
		initial.links.map((link) => ({
			key: link.id,
			label: link.label,
			url: link.url,
			description: link.description,
		})),
	);
	const [savedSnapshot, setSavedSnapshot] = useState(() => JSON.stringify({ form, links }));
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState('');
	const [error, setError] = useState('');
	const [copied, setCopied] = useState(false);

	const publicPath = form.publicSlug ? routes.teachingPublicClass(form.publicSlug) : '';
	const effectiveSlug = savedClass ? savedClass.publicSlug : savedSlug;
	const savedPublicPath = effectiveSlug ? routes.teachingPublicClass(effectiveSlug) : '';
	const isShared = (savedClass ?? initial.class).attendanceVisible;
	const isDirty = JSON.stringify({ form, links }) !== savedSnapshot;
	const leaveDialog = useTeachingLeaveGuard({ dirty: () => isDirty || busy, save });

	async function save() {
		if (busy) return false;
		if (formRef.current && !formRef.current.reportValidity()) return false;
		setBusy(true);
		setMessage('');
		setError('');
		try {
			const updated = await teachingApi<TeachingPublicPageConfig>(
				`/api/admin/teaching/classes/${initial.class.id}/public`,
				{
					method: 'PATCH',
					body: JSON.stringify({
						...form,
						publicSlug: normalizeSlug(form.publicSlug),
						links: links.map(({ label, url, description }) => ({
							label,
							url,
							description,
						})),
					}),
				},
			);
			const nextForm = {
				publicSlug: updated.class.publicSlug ?? '',
				publicTitle: updated.class.publicTitle,
				publicSummary: updated.class.publicSummary,
				publicDescription: updated.class.publicDescription,
				publicAnnouncement: updated.class.publicAnnouncement,
			};
			const nextLinks = updated.links.map((link) => ({
				key: link.id,
				label: link.label,
				url: link.url,
				description: link.description,
			}));
			setForm(nextForm);
			setSavedSlug(updated.class.publicSlug ?? '');
			onSaved?.(updated);
			setLinks(nextLinks);
			setSavedSnapshot(JSON.stringify({ form: nextForm, links: nextLinks }));
			setMessage(
				updated.class.attendanceVisible
					? 'Đã lưu nội dung trang sinh viên.'
					: 'Đã lưu nội dung. Lớp hiện chưa được chia sẻ.',
			);
			return true;
		} catch (reason) {
			setError(reason instanceof Error ? reason.message : 'Không thể lưu trang công khai');
			return false;
		} finally {
			setBusy(false);
		}
	}

	async function copyPublicUrl() {
		if (!isShared || !savedPublicPath) return;
		try {
			await navigator.clipboard.writeText(`${window.location.origin}${savedPublicPath}`);
			setCopied(true);
			window.setTimeout(() => setCopied(false), 1800);
		} catch {
			setError(
				`Không thể sao chép tự động. Hãy sao chép thủ công: ${window.location.origin}${savedPublicPath}`,
			);
		}
	}

	function patchLink(key: string, patch: Partial<LinkDraft>) {
		setLinks((current) => current.map((link) => (link.key === key ? { ...link, ...patch } : link)));
	}

	return (
		<div className="space-y-5">
			{leaveDialog}
			{!hideTopBanner ? (
				<section className="mc-surface flex flex-wrap items-center justify-between gap-4 p-4">
					<div className="flex items-center gap-3">
						<span className="teaching-status" data-tone={isShared ? 'ok' : 'muted'}>
							{isShared ? 'Đang chia sẻ' : 'Chưa chia sẻ'}
						</span>
						<div>
							<p className="text-sm font-semibold text-ink">Nội dung trang sinh viên</p>
							<p className="mc-meta mt-0.5">Giới thiệu và tài nguyên hiển thị cho sinh viên.</p>
						</div>
					</div>
					<div className="flex flex-wrap items-center gap-2">
						{isShared && savedPublicPath ? (
							<button
								type="button"
								className="teaching-icon-button min-h-10 px-3 text-xs font-semibold"
								onClick={() => void copyPublicUrl()}
							>
								<McIcon name="content_copy" size={15} />
								{copied ? 'Đã sao chép' : 'Sao chép liên kết'}
							</button>
						) : null}
						{isShared && savedPublicPath ? (
							<Link
								href={savedPublicPath}
								target="_blank"
								className="teaching-icon-button min-h-10 px-3 text-xs font-semibold"
							>
								<McIcon name="open_in_new" size={15} />
								Mở trang sinh viên
							</Link>
						) : null}
					</div>
				</section>
			) : null}

			<div className="grid min-w-0 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_25rem]">
				<form
					ref={formRef}
					className="min-w-0 space-y-5"
					onSubmit={(event) => {
						event.preventDefault();
						void save();
					}}
				>
					<section className="mc-surface grid gap-4 p-5 md:grid-cols-2">
						<div className="flex flex-wrap items-center justify-between gap-2 md:col-span-2">
							<div>
								<p className="mc-eyebrow">Nhận diện trang</p>
								<h2 className="mt-0.5 text-base font-semibold text-ink">Nội dung hiển thị</h2>
							</div>
							{isDirty ? (
								<span className="teaching-status text-xs" data-tone="warning">
									Chưa lưu thay đổi
								</span>
							) : null}
						</div>
						<StudioField
							label="Đường dẫn trang sinh viên"
							hint={
								publicPath
									? `toiladuykhanh.com${publicPath}`
									: 'Dùng chữ thường, số và dấu gạch ngang.'
							}
						>
							<StudioInput
								required
								minLength={3}
								value={form.publicSlug}
								onChange={(event) => setForm({ ...form, publicSlug: event.target.value })}
								onBlur={() =>
									setForm((current) => ({
										...current,
										publicSlug: normalizeSlug(current.publicSlug),
									}))
								}
							/>
						</StudioField>
						<StudioField label="Tiêu đề hiển thị" hint="Mặc định dùng tên học phần.">
							<StudioInput
								value={form.publicTitle}
								onChange={(event) => setForm({ ...form, publicTitle: event.target.value })}
							/>
						</StudioField>
						<StudioField
							label="Thông báo"
							hint="Thông báo tùy chọn, hiển thị nổi bật ở đầu trang."
							className="md:col-span-2"
						>
							<StudioTextarea
								maxLength={500}
								rows={2}
								value={form.publicAnnouncement}
								onChange={(event) => setForm({ ...form, publicAnnouncement: event.target.value })}
							/>
						</StudioField>
						<StudioField
							label="Tóm tắt ngắn"
							hint={`${form.publicSummary.length}/320 · bắt buộc trước khi chia sẻ`}
							className="md:col-span-2"
						>
							<StudioTextarea
								required
								maxLength={320}
								rows={3}
								value={form.publicSummary}
								onChange={(event) => setForm({ ...form, publicSummary: event.target.value })}
							/>
						</StudioField>
						<StudioField
							label="Mô tả lớp"
							hint="Văn bản thuần túy; xuống dòng được giữ nguyên."
							className="md:col-span-2"
						>
							<StudioTextarea
								maxLength={5000}
								rows={7}
								value={form.publicDescription}
								onChange={(event) => setForm({ ...form, publicDescription: event.target.value })}
							/>
						</StudioField>
					</section>

					<section className="mc-surface p-5">
						<div className="flex flex-wrap items-start justify-between gap-3">
							<div>
								<p className="mc-eyebrow">Tài nguyên</p>
								<h2 className="mt-0.5 text-base font-semibold text-ink">Liên kết quan trọng</h2>
								<p className="mc-meta mt-0.5 text-xs">
									Thêm tối đa 20 liên kết (slide, đề cương, tài liệu). Chỉ chấp nhận http:// hoặc
									https://.
								</p>
							</div>
							<StudioButton
								variant="secondary"
								size="sm"
								disabled={links.length >= 20}
								onClick={() =>
									setLinks((current) => [
										...current,
										{ key: `new-${Date.now()}`, label: '', url: '', description: '' },
									])
								}
							>
								<McIcon name="add" size={16} />
								Thêm liên kết
							</StudioButton>
						</div>
						<div className="mt-4 space-y-3">
							{links.length ? (
								links.map((link, index) => (
									<div
										key={link.key}
										className="grid gap-3 rounded-[var(--mc-r-sm)] border border-mc-rule bg-surface-sunken/35 p-4 md:grid-cols-2"
									>
										<StudioField label={`Nhãn liên kết ${index + 1}`}>
											<StudioInput
												required
												value={link.label}
												onChange={(event) => patchLink(link.key, { label: event.target.value })}
											/>
										</StudioField>
										<StudioField label="URL">
											<StudioInput
												required
												type="url"
												placeholder="https://..."
												value={link.url}
												onChange={(event) => patchLink(link.key, { url: event.target.value })}
											/>
										</StudioField>
										<StudioField label="Mô tả" className="md:col-span-2">
											<StudioInput
												value={link.description}
												onChange={(event) =>
													patchLink(link.key, { description: event.target.value })
												}
											/>
										</StudioField>
										<div className="flex justify-end md:col-span-2">
											<StudioButton
												variant="quiet"
												size="sm"
												onClick={() =>
													setLinks((current) => current.filter((item) => item.key !== link.key))
												}
											>
												Xóa
											</StudioButton>
										</div>
									</div>
								))
							) : (
								<p className="rounded-[var(--mc-r-sm)] bg-surface-sunken p-4 text-xs text-ink-secondary">
									Chưa có tài nguyên công khai.
								</p>
							)}
						</div>
					</section>

					<div className="mc-surface flex flex-wrap items-center justify-between gap-3 p-4">
						<div className="min-w-0">
							{message ? <p className="text-sm font-semibold text-mc-done">{message}</p> : null}
							{error ? (
								<p
									role="alert"
									tabIndex={-1}
									ref={(node) => {
										node?.focus();
									}}
									className="text-sm font-semibold text-error"
								>
									{error}
								</p>
							) : null}
							{!message && !error ? (
								<p className="text-xs text-ink-secondary">
									{isDirty
										? 'Có thay đổi chưa lưu trong nội dung hoặc liên kết.'
										: 'Mọi thay đổi nội dung đã được lưu.'}
								</p>
							) : null}
						</div>
						<StudioButton type="submit" disabled={busy}>
							{busy ? 'Đang lưu…' : 'Lưu nội dung'}
						</StudioButton>
					</div>
				</form>

				<aside className="min-w-0 xl:sticky xl:top-6">
					<div className="mc-surface overflow-hidden">
						<div className="flex items-center justify-between gap-2 border-b border-mc-rule bg-surface-sunken px-3.5 py-2.5 text-xs">
							<span className="truncate font-mono text-ink-secondary">
								{publicPath ? `toiladuykhanh.com${publicPath}` : 'Xem trước trang sinh viên'}
							</span>
							<span
								className="teaching-status shrink-0 text-xs"
								data-tone={isShared ? 'ok' : 'muted'}
							>
								{isShared ? 'Đang chia sẻ' : 'Chưa chia sẻ'}
							</span>
						</div>
						<div className="p-4 sm:p-5">
							<p className="mc-eyebrow">Xem trước trực tiếp</p>
							<h2 className="mt-1 mb-3 text-lg font-semibold text-ink">
								{form.publicTitle || initial.class.courseName}
							</h2>
							{form.publicSummary ||
							form.publicDescription ||
							form.publicAnnouncement ||
							links.length > 0 ? (
								<StudentClassIntro
									summary={form.publicSummary}
									description={form.publicDescription}
									announcement={form.publicAnnouncement}
									links={links.map((link) => ({ ...link, id: link.key }))}
								/>
							) : (
								<p className="rounded-lg border border-dashed border-mc-rule p-4 text-xs text-ink-secondary">
									Nhập tóm tắt, mô tả hoặc thông báo để xem trước bố cục trang sinh viên tại đây.
								</p>
							)}
						</div>
					</div>
				</aside>
			</div>
		</div>
	);
}
