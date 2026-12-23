'use client';

import { useState } from 'react';
import { useTeachingLeaveGuard } from './useTeachingLeaveGuard';
import { useRouter } from 'next/navigation';

import { useAdminConfirm } from '@/components/admin/useAdminConfirm';
import {
	StudioButton,
	StudioField,
	StudioInput,
	StudioSelect,
} from '@/components/workspace/controls';
import { McIcon } from '@/components/workspace/ui';
import { teachingApi } from '@/components/teaching/admin/api';
import type { TeachingClassRecord } from '@/features/teaching/types';

export interface ClassLecturerOption {
	id: string;
	name: string;
	email: string;
}

export function SettingsForm({
	teachingClass,
	lecturers = [],
}: {
	teachingClass: TeachingClassRecord;
	/** Accounts with the lecturer role. */
	lecturers?: ClassLecturerOption[];
}) {
	const router = useRouter();
	const { confirm, dialog } = useAdminConfirm();
	const [form, setForm] = useState(teachingClass);
	const [status, setStatus] = useState(teachingClass.status);
	const [savedStatus, setSavedStatus] = useState(teachingClass.status);
	const [statusBusy, setStatusBusy] = useState(false);
	const [statusMessage, setStatusMessage] = useState('');
	const [advancedOpen, setAdvancedOpen] = useState(false);
	const [message, setMessage] = useState<string | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [savedSnapshot, setSavedSnapshot] = useState(JSON.stringify(teachingClass));
	const [savedTeacherId, setSavedTeacherId] = useState(teachingClass.teacherUserId);
	const [busy, setBusy] = useState(false);
	const isDirty = JSON.stringify(form) !== savedSnapshot;
	const leaveDialog = useTeachingLeaveGuard({ dirty: () => isDirty || busy, save: () => save() });

	async function save(event?: React.FormEvent) {
		event?.preventDefault();
		if (busy) return false;
		setBusy(true);
		setError(null);
		try {
			await teachingApi(`/api/admin/teaching/classes/${teachingClass.id}`, {
				method: 'PATCH',
				body: JSON.stringify({
					groupNo: form.groupNo,
					term: form.term,
					credits: form.credits,
					lecturerName: form.lecturerName,
					lecturerCode: form.lecturerCode,
					totalWeeks: form.totalWeeks,
					attendanceMaxPoints: form.attendanceMaxPoints,
					cpMaxPoints: form.cpMaxPoints,
					absenceDeductionPoints: form.absenceDeductionPoints,
					lateDeductionPoints: form.lateDeductionPoints,
					lateCountsTowardAbsenceThreshold: form.lateCountsTowardAbsenceThreshold,
					exceedingAbsenceZeroesAttendance: form.exceedingAbsenceZeroesAttendance,
					giftDeductionPoints: form.giftDeductionPoints,
					absenceThresholdPercent: form.absenceThresholdPercent,
					lateGraceMinutes: form.lateGraceMinutes,
					// Sent only when changed, so other settings still save if that account lost the role.
					...(form.teacherUserId === savedTeacherId ? {} : { teacherUserId: form.teacherUserId }),
				}),
			});
			setMessage('Đã lưu thiết lập');
			setSavedSnapshot(JSON.stringify(form));
			setSavedTeacherId(form.teacherUserId);
			router.refresh();
			return true;
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không thể lưu thiết lập');
			return false;
		} finally {
			setBusy(false);
		}
	}

	return (
		<div className="min-w-0 space-y-5">
			{leaveDialog}
			{dialog}
			<form className="mc-surface grid gap-4 p-5 md:grid-cols-2" onSubmit={save}>
				<div className="flex flex-wrap items-center justify-between gap-2 md:col-span-2">
					<div>
						<h2 className="text-base font-semibold text-ink">Thông tin cơ bản</h2>
						<p className="mt-0.5 text-xs text-ink-secondary">
							Mã học phần và tên môn được quản lý từ trang môn học.
						</p>
					</div>
					{isDirty ? (
						<span className="teaching-status text-xs" data-tone="warning">
							Có thay đổi chưa lưu
						</span>
					) : null}
				</div>
				<StudioField label="Mã học phần">
					<StudioInput value={form.courseCode} readOnly />
				</StudioField>
				<StudioField label="Tên học phần">
					<StudioInput value={form.courseName} readOnly />
				</StudioField>
				<StudioField label="Mã lớp">
					<StudioInput
						value={form.groupNo}
						onChange={(event) => setForm({ ...form, groupNo: event.target.value })}
					/>
				</StudioField>
				<StudioField label="Học kỳ">
					<StudioInput
						value={form.term}
						onChange={(event) => setForm({ ...form, term: event.target.value })}
					/>
				</StudioField>
				<StudioField
					label="Giáo viên phụ trách"
					hint="Người này điểm danh, chấm điểm và chạy game của lớp. Cấp quyền Giáo viên ở trang Người dùng trước."
				>
					<StudioSelect
						value={form.teacherUserId ?? ''}
						onChange={(event) => {
							const teacher = lecturers.find((item) => item.id === event.target.value);
							setForm({
								...form,
								teacherUserId: event.target.value || null,
								// Students must not keep reading the previous lecturer's name.
								lecturerName: teacher?.name ?? form.lecturerName,
							});
						}}
					>
						<option value="">Chỉ admin</option>
						{form.teacherUserId && !lecturers.some((item) => item.id === form.teacherUserId) ? (
							<option value={form.teacherUserId}>Tài khoản không còn quyền giáo viên</option>
						) : null}
						{lecturers.map((item) => (
							<option key={item.id} value={item.id}>
								{item.name} · {item.email}
							</option>
						))}
					</StudioSelect>
				</StudioField>
				<StudioField
					label="Tên giảng viên (sinh viên thấy)"
					hint="Tự điền theo giáo viên phụ trách, sửa lại được."
				>
					<StudioInput
						value={form.lecturerName}
						onChange={(event) => setForm({ ...form, lecturerName: event.target.value })}
					/>
				</StudioField>
				<StudioField label="Mã giảng viên">
					<StudioInput
						value={form.lecturerCode}
						onChange={(event) => setForm({ ...form, lecturerCode: event.target.value })}
					/>
				</StudioField>
				<StudioField label="Tổng số tuần">
					<StudioInput
						type="number"
						min={1}
						max={20}
						value={form.totalWeeks}
						onChange={(event) => setForm({ ...form, totalWeeks: Number(event.target.value) })}
					/>
				</StudioField>
				<StudioField label="Số tín chỉ">
					<StudioInput
						type="number"
						min={1}
						max={20}
						value={form.credits ?? ''}
						onChange={(event) =>
							setForm({
								...form,
								credits: event.target.value === '' ? null : Number(event.target.value),
							})
						}
					/>
				</StudioField>

				<div className="space-y-3 border-t border-mc-rule pt-4 md:col-span-2">
					<div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-mc-rule bg-surface-sunken/70 px-3.5 py-2.5 text-xs text-ink-secondary">
						<div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
							<span>
								<strong className="font-semibold text-ink">Thang điểm:</strong> CC{' '}
								{form.attendanceMaxPoints} + CP {form.cpMaxPoints} ={' '}
								{form.attendanceMaxPoints + form.cpMaxPoints}
							</span>
							<span aria-hidden>·</span>
							<span>Vắng −{form.absenceDeductionPoints}</span>
							<span>Muộn −{form.lateDeductionPoints}</span>
							<span>Gift −{form.giftDeductionPoints}</span>
							<span aria-hidden>·</span>
							<span>
								{form.exceedingAbsenceZeroesAttendance ? 'CC=0 khi vắng' : 'Cấm thi'} &gt;
								{form.absenceThresholdPercent}%
							</span>
						</div>
						<button
							type="button"
							className="teaching-icon-button min-h-8 shrink-0 px-2.5 text-xs font-semibold text-accent"
							aria-expanded={advancedOpen}
							onClick={() => setAdvancedOpen((open) => !open)}
						>
							<span>{advancedOpen ? 'Thu gọn thiết lập nâng cao' : 'Thiết lập nâng cao'}</span>
							<McIcon
								name="expand_more"
								size={15}
								className={
									advancedOpen ? 'rotate-180 transition-transform' : 'transition-transform'
								}
							/>
						</button>
					</div>
				</div>

				{advancedOpen ? (
					<>
						<StudioField label="Chuyên cần tối đa">
							<StudioInput
								type="number"
								min={0}
								max={10}
								step={0.5}
								value={form.attendanceMaxPoints}
								onChange={(event) =>
									setForm({ ...form, attendanceMaxPoints: Number(event.target.value) })
								}
							/>
						</StudioField>
						<StudioField label="CP tối đa">
							<StudioInput
								type="number"
								min={0}
								max={10}
								step={0.5}
								value={form.cpMaxPoints}
								onChange={(event) => setForm({ ...form, cpMaxPoints: Number(event.target.value) })}
							/>
						</StudioField>
						<StudioField label="Mức trừ mỗi buổi vắng">
							<StudioInput
								type="number"
								min={0}
								max={10}
								step={0.25}
								value={form.absenceDeductionPoints}
								onChange={(event) =>
									setForm({ ...form, absenceDeductionPoints: Number(event.target.value) })
								}
							/>
						</StudioField>
						<StudioField label="Mức trừ đi muộn">
							<StudioInput
								type="number"
								min={0}
								max={10}
								step={0.25}
								value={form.lateDeductionPoints}
								onChange={(event) =>
									setForm({ ...form, lateDeductionPoints: Number(event.target.value) })
								}
							/>
						</StudioField>
						<StudioField label="Mức trừ mỗi Gift">
							<StudioInput
								type="number"
								min={0}
								max={10}
								step={0.25}
								value={form.giftDeductionPoints}
								onChange={(event) =>
									setForm({ ...form, giftDeductionPoints: Number(event.target.value) })
								}
							/>
						</StudioField>
						<StudioField label="Ngưỡng cấm thi (%)">
							<StudioInput
								type="number"
								value={form.absenceThresholdPercent}
								onChange={(event) =>
									setForm({ ...form, absenceThresholdPercent: Number(event.target.value) })
								}
							/>
						</StudioField>
						<StudioField label="Số phút cho phép đi muộn">
							<StudioInput
								type="number"
								min={0}
								value={form.lateGraceMinutes}
								onChange={(event) =>
									setForm({ ...form, lateGraceMinutes: Number(event.target.value) })
								}
							/>
						</StudioField>
						<label className="flex items-center gap-2 text-sm text-ink">
							<input
								type="checkbox"
								checked={form.lateCountsTowardAbsenceThreshold}
								onChange={(event) =>
									setForm({ ...form, lateCountsTowardAbsenceThreshold: event.target.checked })
								}
							/>
							Đi muộn tính vào ngưỡng vắng
						</label>
						<label className="flex items-center gap-2 text-sm text-ink md:col-span-2">
							<input
								type="checkbox"
								checked={form.exceedingAbsenceZeroesAttendance}
								onChange={(event) =>
									setForm({ ...form, exceedingAbsenceZeroesAttendance: event.target.checked })
								}
							/>
							Vắng quá ngưỡng vẫn được thi (điểm chuyên cần tự động về 0)
						</label>
						<div className="flex flex-wrap gap-2 border-t border-mc-rule pt-3 md:col-span-2">
							<StudioButton
								type="button"
								variant="secondary"
								disabled={busy}
								onClick={async () => {
									const ok = await confirm({
										title: 'Chuyển buổi muộn thành đúng giờ',
										description:
											'Tất cả lượt điểm danh Muộn trong lớp này sẽ được đổi thành Có mặt và lưu ghi chú ẩn. Thao tác không thể tự hoàn tác.',
										confirmLabel: 'Thực hiện chuyển đổi',
									});
									if (!ok) return;
									setBusy(true);
									setError(null);
									setMessage(null);
									try {
										const result = await teachingApi<{ updatedCount: number }>(
											`/api/admin/teaching/classes/${teachingClass.id}/convert-late-to-present`,
											{ method: 'POST' },
										);
										setMessage(
											`Đã chuyển ${result.updatedCount} buổi muộn thành đúng giờ (đã lưu note ẩn).`,
										);
										router.refresh();
									} catch (err) {
										setError(err instanceof Error ? err.message : 'Không thể chuyển buổi muộn');
									} finally {
										setBusy(false);
									}
								}}
							>
								Chuyển buổi muộn → Đúng giờ (lưu note)
							</StudioButton>
							<StudioButton
								type="button"
								variant="secondary"
								disabled={busy}
								onClick={async () => {
									const ok = await confirm({
										title: 'Mã hoá SĐT/email sinh viên',
										description:
											'Mã hoá toàn bộ số điện thoại và email dạng văn bản thuần hiện có của sinh viên trong hệ thống?',
										confirmLabel: 'Bắt đầu mã hoá',
									});
									if (!ok) return;
									setBusy(true);
									setError(null);
									setMessage(null);
									try {
										const result = await teachingApi<{ encryptedCount: number }>(
											'/api/admin/teaching/students/encrypt-pii',
											{ method: 'POST' },
										);
										setMessage(`Đã mã hoá SĐT/email cho ${result.encryptedCount} sinh viên.`);
									} catch (err) {
										setError(err instanceof Error ? err.message : 'Không thể mã hoá PII');
									} finally {
										setBusy(false);
									}
								}}
							>
								Mã hoá SĐT/email sinh viên
							</StudioButton>
						</div>
						<div className="rounded-[var(--mc-r-sm)] border border-mc-rule bg-surface-sunken p-3 text-sm text-ink-secondary md:col-span-2">
							<strong className="text-ink">Preview:</strong> Chuyên cần {form.attendanceMaxPoints} +
							CP {form.cpMaxPoints} = {form.attendanceMaxPoints + form.cpMaxPoints}.
						</div>
					</>
				) : null}

				<div className="teaching-save-bar flex items-center justify-between gap-3 border-t border-mc-rule pt-4 md:col-span-2">
					<div>
						{message ? <p className="text-sm font-medium text-accent">{message}</p> : null}
						{error ? <p className="text-sm font-medium text-error">{error}</p> : null}
					</div>
					<StudioButton type="submit" disabled={!isDirty || busy}>
						{busy ? 'Đang lưu…' : 'Lưu thiết lập'}
					</StudioButton>
				</div>
			</form>

			<section className="mc-surface grid gap-3 border-error/25 p-5">
				<h2 className="text-sm font-semibold text-error">Hành động nguy hiểm</h2>
				<p className="text-sm text-ink-secondary">
					Lưu trữ lớp từ danh sách môn. Trạng thái hiện tại:{' '}
					<strong>{status === 'ACTIVE' ? 'Đang dạy' : 'Đã lưu trữ'}</strong>.
				</p>
				<StudioField label="Trạng thái lớp">
					<StudioSelect
						value={status}
						onChange={(event) => setStatus(event.target.value as 'ACTIVE' | 'ARCHIVED')}
					>
						<option value="ACTIVE">Đang hoạt động</option>
						<option value="ARCHIVED">Đã lưu trữ</option>
					</StudioSelect>
				</StudioField>
				<div className="flex justify-end">
					<StudioButton
						variant="danger"
						disabled={statusBusy || status === savedStatus}
						onClick={() => {
							setStatusBusy(true);
							setStatusMessage('');
							void teachingApi(`/api/admin/teaching/classes/${teachingClass.id}`, {
								method: 'PATCH',
								body: JSON.stringify({ status: status }),
							})
								.then(() => {
									setSavedStatus(status);
									setStatusMessage('Đã cập nhật trạng thái');
									router.refresh();
								})
								.catch((err: unknown) => {
									setStatusMessage(err instanceof Error ? err.message : 'Không thể đổi trạng thái');
								})
								.finally(() => setStatusBusy(false));
						}}
					>
						{statusBusy ? 'Đang cập nhật…' : 'Cập nhật trạng thái'}
					</StudioButton>
				</div>
				{statusMessage ? (
					<p role="status" className="text-sm">
						{statusMessage}
					</p>
				) : null}
			</section>
		</div>
	);
}
