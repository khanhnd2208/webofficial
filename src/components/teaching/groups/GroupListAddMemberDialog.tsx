'use client';

import { Dialog } from '@/components/ui/Dialog';
import type { TeachingGroupBoard } from '@/features/teaching/types';

export type GroupMemberPreview = {
	resolved: Array<{
		enrollmentId: string;
		studentCode: string;
		familyName: string;
		givenName: string;
	}>;
	errors: string[];
	remaining: number;
	capacity: number;
	currentCount: number;
};

function fullName(familyName: string, givenName: string) {
	return `${familyName} ${givenName}`.trim();
}

export function GroupListAddMemberDialog({
	open,
	saving,
	remaining,
	pickerQuery,
	pickerSuggestions,
	bulkPasteOpen,
	codesDraft,
	preview,
	previewLoading,
	onPickerQueryChange,
	onQuickAdd,
	onToggleBulkPaste,
	onCodesDraftChange,
	onRunPreview,
	onSaveBulk,
	onClose,
}: {
	open: boolean;
	saving: boolean;
	remaining: number;
	pickerQuery: string;
	pickerSuggestions: TeachingGroupBoard['unassigned'];
	bulkPasteOpen: boolean;
	codesDraft: string;
	preview: GroupMemberPreview | null;
	previewLoading: boolean;
	onPickerQueryChange: (value: string) => void;
	onQuickAdd: (studentCode: string) => void;
	onToggleBulkPaste: () => void;
	onCodesDraftChange: (value: string) => void;
	onRunPreview: () => void;
	onSaveBulk: () => void;
	onClose: () => void;
}) {
	if (!open) return null;

	return (
		<Dialog open title="Thêm sinh viên" onClose={onClose}>
			<div className="space-y-4">
				{remaining <= 0 ? (
					<p role="alert" className="text-sm text-danger">
						Nhóm đã đủ thành viên. Hãy tăng sức chứa nhóm trước khi thêm.
					</p>
				) : (
					<label className="relative block text-sm">
						<span className="mb-1 block font-medium">Tìm sinh viên theo mã hoặc tên</span>
						<input
							type="text"
							autoComplete="off"
							disabled={saving}
							className="mc-input w-full"
							value={pickerQuery}
							onChange={(event) => onPickerQueryChange(event.target.value)}
							onKeyDown={(event) => {
								if (event.key !== 'Enter') return;
								const first = pickerSuggestions[0];
								if (first) onQuickAdd(first.studentCode);
							}}
							placeholder="Nhập mã sinh viên hoặc tên…"
						/>
						{pickerQuery.trim() ? (
							<ul className="mc-surface absolute z-10 mt-1 max-h-64 w-full overflow-y-auto border border-mc-rule shadow-lg">
								{pickerSuggestions.length ? (
									pickerSuggestions.map((student) => (
										<li key={student.enrollmentId}>
											<button
												type="button"
												disabled={saving}
												className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-surface-sunken disabled:opacity-50"
												onClick={() => onQuickAdd(student.studentCode)}
											>
												<span>
													<span className="font-medium text-ink">
														{fullName(student.familyName, student.givenName)}
													</span>
													<span className="block text-xs text-ink-secondary">
														{student.studentCode}
													</span>
												</span>
												<span className="text-xs font-semibold text-accent">Thêm</span>
											</button>
										</li>
									))
								) : (
									<li className="px-3 py-2 text-sm text-ink-secondary">
										Không tìm thấy sinh viên chưa xếp nhóm phù hợp.
									</li>
								)}
							</ul>
						) : null}
					</label>
				)}

				<button
					type="button"
					className="text-xs font-medium text-ink-secondary underline"
					onClick={onToggleBulkPaste}
				>
					{bulkPasteOpen ? 'Ẩn dán nhiều mã cùng lúc' : 'Hoặc dán nhiều mã cùng lúc (Excel)'}
				</button>

				{bulkPasteOpen ? (
					<div className="space-y-4 border-t border-mc-rule pt-4">
						<label className="block text-sm">
							<span className="mb-1 block font-medium">Mã sinh viên (một hoặc nhiều dòng)</span>
							<textarea
								disabled={saving}
								className="mc-input min-h-32 w-full font-mono text-sm"
								value={codesDraft}
								onChange={(event) => onCodesDraftChange(event.target.value)}
								placeholder="Dán từ Excel hoặc nhập từng mã…"
							/>
						</label>
						{previewLoading ? <p className="text-xs text-ink-secondary">Đang kiểm tra…</p> : null}
						{preview?.resolved.length ? (
							<div className="rounded-[var(--mc-r-sm)] border border-mc-rule bg-surface-sunken p-3 text-sm">
								<p className="font-medium text-ink">
									{preview.resolved.length} mã hợp lệ · còn {preview.remaining} chỗ
								</p>
								<ul className="mt-2 space-y-1 text-ink-secondary">
									{preview.resolved.map((item) => (
										<li key={item.enrollmentId}>
											{item.studentCode} — {fullName(item.familyName, item.givenName)}
										</li>
									))}
								</ul>
							</div>
						) : null}
						{preview && preview.resolved.length > preview.remaining ? (
							<p role="alert" className="text-sm text-danger">
								Số sinh viên vượt {preview.remaining} chỗ còn lại. Hãy bớt mã hoặc tăng sức chứa
								nhóm.
							</p>
						) : null}
						{preview?.errors.length ? (
							<div className="rounded-[var(--mc-r-sm)] border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
								<p className="font-medium">Các mã sau sẽ bị bỏ qua khi lưu:</p>
								{preview.errors.map((error) => (
									<p key={error}>{error}</p>
								))}
							</div>
						) : null}
						<div className="flex justify-end gap-2">
							<button
								type="button"
								className="mc-button mc-button-secondary"
								onClick={onRunPreview}
								disabled={previewLoading}
							>
								Kiểm tra mã
							</button>
							<button
								type="button"
								className="mc-button mc-button-primary"
								onClick={onSaveBulk}
								disabled={
									saving ||
									previewLoading ||
									!preview?.resolved.length ||
									preview.resolved.length > preview.remaining
								}
							>
								Lưu
							</button>
						</div>
					</div>
				) : null}

				<div className="flex justify-end">
					<button
						type="button"
						disabled={saving}
						className="mc-button mc-button-secondary"
						onClick={onClose}
					>
						Đóng
					</button>
				</div>
			</div>
		</Dialog>
	);
}
