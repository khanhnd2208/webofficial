'use client';

import { useState } from 'react';
import Link from 'next/link';

import { StudioButton, StudioField, StudioTextarea } from '@/components/workspace/controls';
import { McIcon } from '@/components/workspace/ui';
import { absoluteUrl } from '@/config/site';
import type { TeachingAttendanceBoardConfig } from '@/features/teaching/types';

import { useTeachingReadOnly } from '../TeachingAccess';
import { teachingApi } from './api';
import { useTeachingLeaveGuard } from './useTeachingLeaveGuard';

export function AttendanceBoardPanel({
	initial,
	publicPath,
	onSaved,
}: {
	initial: TeachingAttendanceBoardConfig;
	publicPath?: string | null;
	onSaved?: (updated: TeachingAttendanceBoardConfig) => void;
}) {
	const readOnly = useTeachingReadOnly();
	const [config, setConfig] = useState(initial);
	const [rules, setRules] = useState(initial.classRules);
	const [busy, setBusy] = useState(false);
	const [message, setMessage] = useState('');
	const [error, setError] = useState('');
	const [copied, setCopied] = useState(false);

	const sharePath = publicPath === undefined ? config.publicPath : publicPath;
	const rulesDirty = rules !== config.classRules;
	const leaveDialog = useTeachingLeaveGuard({
		dirty: () => rulesDirty || busy,
		save: () => save({ shared: config.attendanceVisible, classRules: rules }),
	});
	const shareUrl = sharePath ? absoluteUrl(sharePath) : null;

	async function save(next: { shared: boolean; classRules?: string; scoresVisible?: boolean }) {
		if (busy) return false;
		setBusy(true);
		setMessage('');
		setError('');
		try {
			const updated = await teachingApi<TeachingAttendanceBoardConfig>(
				`/api/admin/teaching/classes/${config.class.id}/share`,
				{
					method: 'PATCH',
					body: JSON.stringify(next),
				},
			);
			setConfig(updated);
			onSaved?.(updated);
			if (next.classRules !== undefined) setRules(updated.classRules);
			setMessage(
				next.scoresVisible !== undefined
					? next.scoresVisible
						? 'Sinh viên xem được điểm danh và điểm.'
						: 'Đã ẩn điểm danh và điểm trên trang sinh viên.'
					: next.classRules !== undefined
						? 'Đã lưu nội quy.'
						: next.shared
							? 'Đã chia sẻ. Ai có đường dẫn đều có thể theo dõi toàn bộ lớp.'
							: 'Đã tắt chia sẻ.',
			);
			return true;
		} catch (reason) {
			setError(reason instanceof Error ? reason.message : 'Không thể lưu bảng điểm danh');
			return false;
		} finally {
			setBusy(false);
		}
	}

	async function copyLink() {
		if (!shareUrl) return;
		try {
			await navigator.clipboard.writeText(shareUrl);
			setCopied(true);
			window.setTimeout(() => setCopied(false), 1800);
		} catch {
			setError(`Không thể sao chép tự động. Hãy sao chép thủ công: ${shareUrl}`);
		}
	}

	return (
		<div className="space-y-4">
			{leaveDialog}
			<section className="mc-surface space-y-4 p-4 sm:p-5" aria-label="Chia sẻ trang sinh viên">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<div className="flex flex-wrap items-center gap-3">
						<span className="teaching-status" data-tone={config.attendanceVisible ? 'ok' : 'muted'}>
							{config.attendanceVisible ? 'Đang chia sẻ' : 'Chưa chia sẻ'}
						</span>
						<div>
							<h2 className="text-sm font-semibold text-ink">Chia sẻ trang sinh viên</h2>
							<p className="mc-meta mt-0.5 text-xs">
								Sinh viên dùng đường dẫn để xem giới thiệu lớp, điểm danh, điểm CP, ghi chú và
								Active Recall. Trang không lập chỉ mục trên công cụ tìm kiếm.
							</p>
						</div>
					</div>
					<StudioButton
						hidden={readOnly}
						variant={config.attendanceVisible ? 'secondary' : 'primary'}
						disabled={busy}
						onClick={() => void save({ shared: !config.attendanceVisible })}
					>
						{config.attendanceVisible ? 'Tắt chia sẻ' : 'Chia sẻ cho sinh viên'}
					</StudioButton>
				</div>

				<div className="flex min-w-0 flex-wrap items-center gap-2 border-t border-mc-rule pt-3">
					<code className="flex min-h-10 min-w-0 max-w-full flex-1 items-center overflow-x-auto rounded-[var(--mc-r-sm)] border border-mc-rule bg-surface-sunken px-3 py-1.5 text-xs text-ink">
						{shareUrl ??
							(readOnly
								? 'Lớp này chưa có đường dẫn công khai.'
								: 'Bấm Chia sẻ cho sinh viên để tạo đường dẫn công khai.')}
					</code>
					<StudioButton variant="secondary" disabled={!shareUrl} onClick={() => void copyLink()}>
						<McIcon name={copied ? 'check' : 'content_copy'} size={15} />
						{copied ? 'Đã sao chép' : 'Sao chép'}
					</StudioButton>
					{sharePath && config.attendanceVisible ? (
						<Link
							href={sharePath}
							target="_blank"
							className="teaching-icon-button min-h-10 px-3.5 text-xs font-semibold text-ink"
						>
							<McIcon name="open_in_new" size={15} />
							Mở trang sinh viên
						</Link>
					) : null}
				</div>

				<div className="flex flex-wrap items-center justify-between gap-3 border-t border-mc-rule pt-3">
					<div>
						<h3 className="text-sm font-semibold text-ink">
							{config.scoresVisible ? 'Đang hiện điểm' : 'Đang ẩn điểm'}
						</h3>
						<p className="mc-meta mt-0.5 text-xs">
							Gồm điểm danh, CP và tổng điểm. Khi ẩn, sinh viên vẫn xem được thông tin lớp và ôn
							tập.
						</p>
					</div>
					<StudioButton
						hidden={readOnly}
						variant="secondary"
						disabled={busy}
						onClick={() =>
							void save({
								shared: config.attendanceVisible,
								scoresVisible: !config.scoresVisible,
							})
						}
					>
						{config.scoresVisible ? 'Ẩn điểm' : 'Hiện điểm'}
					</StudioButton>
				</div>

				{!config.attendanceVisible && !readOnly ? (
					<div className="mc-banner" data-tone="warning">
						Lưu ý: khi chia sẻ, bất kỳ ai có đường dẫn đều xem được điểm danh, CP và nhóm của lớp
						(mã sinh viên hiển thị dạng che bớt).
					</div>
				) : null}

				{message ? (
					<p className="mc-banner" data-tone="ok">
						{message}
					</p>
				) : null}
				{error ? (
					<p className="mc-banner" data-tone="error">
						{error}
					</p>
				) : null}
			</section>

			<section className="mc-surface space-y-3 p-4 sm:p-5">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<div>
						<h2 className="text-sm font-semibold text-ink">Quy định hiển thị cho sinh viên</h2>
						<p className="mc-meta mt-0.5 text-xs">
							Hiển thị trong mục Thông tin trên trang sinh viên. Mỗi nội dung một dòng.
						</p>
					</div>
					<StudioButton
						hidden={readOnly}
						size="sm"
						disabled={busy || !rulesDirty}
						onClick={() => void save({ shared: config.attendanceVisible, classRules: rules })}
					>
						{busy ? 'Đang lưu…' : 'Lưu nội quy'}
					</StudioButton>
				</div>
				<StudioField label="Nội quy lớp">
					<StudioTextarea
						value={rules}
						readOnly={readOnly}
						onChange={(event) => setRules(event.target.value)}
						rows={5}
						maxLength={2000}
						placeholder={
							readOnly ? 'Lớp này chưa có nội quy.' : 'Nhập nội quy lớp, mỗi nội dung một dòng…'
						}
					/>
				</StudioField>
			</section>
		</div>
	);
}
