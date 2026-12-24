'use client';

import { TeachingIcon } from '../ui/TeachingIcon';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import { useAdminConfirm } from '@/components/admin/useAdminConfirm';
import { StudioButton } from '@/components/workspace/controls';
import { teachingApi } from '@/components/teaching/admin/api';
import { formatDob } from '@/components/teaching/admin/attendanceLabels';
import { StudentIntakeWorkspace } from '@/components/teaching/admin/StudentIntakeWorkspace';
import { Sheet } from '@/components/ui/Dialog';
import { LEARNING_EXPERIENCE_SHORT_NAME } from '@/features/teaching/domain/learningExperience';
import type {
	LearningExperienceChoice,
	TeachingRosterStudent,
	TeachingTutorialRecord,
} from '@/features/teaching/types';
import { useTeachingAdmin, useTeachingReadOnly } from '@/components/teaching/TeachingAccess';

type StudentEditDraft = {
	enrollmentId: string;
	studentCode: string;
	orderNo: string;
	familyName: string;
	givenName: string;
	homeClassCode: string;
	majorName: string;
	dateOfBirth: string;
};

const STATUS_OPTIONS = [
	{ id: 'ACTIVE', label: 'Đang học' },
	{ id: 'WITHDRAWN', label: 'Đã rút' },
	{ id: 'all', label: 'Tất cả' },
] as const;

export function RosterWorkspace({
	classId,
	tutorials,
	students,
}: {
	classId: string;
	tutorials: TeachingTutorialRecord[];
	students: TeachingRosterStudent[];
}) {
	const router = useRouter();
	const isAdmin = useTeachingAdmin();
	const readOnly = useTeachingReadOnly();
	const { confirm, dialog } = useAdminConfirm();
	const [error, setError] = useState<string | null>(null);
	const [importMessage, setImportMessage] = useState('');
	const [editing, setEditing] = useState<StudentEditDraft | null>(null);
	const [savingEdit, setSavingEdit] = useState(false);
	const [addOpen, setAddOpen] = useState(false);
	const [query, setQuery] = useState('');
	const [statusFilter, setStatusFilter] = useState<'all' | 'ACTIVE' | 'WITHDRAWN'>('ACTIVE');
	const [tutorialFilter, setTutorialFilter] = useState('all');

	const counts = useMemo(
		() => ({
			ACTIVE: students.filter((student) => student.status === 'ACTIVE').length,
			WITHDRAWN: students.filter((student) => student.status === 'WITHDRAWN').length,
			all: students.length,
			unassigned: students.filter(
				(student) => student.status === 'ACTIVE' && !student.tutorialClassId,
			).length,
		}),
		[students],
	);

	const filteredStudents = useMemo(() => {
		const normalized = query
			.trim()
			.toLowerCase()
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.replace(/đ/g, 'd');
		return students.filter((student) => {
			const matchesQuery =
				!normalized ||
				`${student.studentCode} ${student.familyName} ${student.givenName} ${student.homeClassCode} ${student.majorName}`
					.toLowerCase()
					.normalize('NFD')
					.replace(/[\u0300-\u036f]/g, '')
					.replace(/đ/g, 'd')
					.includes(normalized);
			const matchesStatus = statusFilter === 'all' || student.status === statusFilter;
			const matchesTutorial =
				tutorialFilter === 'all' ||
				(tutorialFilter === 'unassigned'
					? !student.tutorialClassId
					: student.tutorialClassId === tutorialFilter);
			return matchesQuery && matchesStatus && matchesTutorial;
		});
	}, [students, query, statusFilter, tutorialFilter]);

	async function assignTutorial(enrollmentId: string, tutorialClassId: string) {
		setError(null);
		try {
			await teachingApi(`/api/admin/teaching/enrollments/${enrollmentId}`, {
				method: 'PATCH',
				body: JSON.stringify({ tutorialClassId: tutorialClassId || null }),
			});
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không thể phân tutorial');
		}
	}

	async function updateLearningExperience(
		enrollmentId: string,
		learningExperience: LearningExperienceChoice | null,
	) {
		setError(null);
		try {
			await teachingApi(`/api/admin/teaching/enrollments/${enrollmentId}`, {
				method: 'PATCH',
				body: JSON.stringify({ learningExperience }),
			});
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không thể đổi phong cách học');
		}
	}

	/** Students choose once; the lecturer can change it, or clear it so they choose again. */
	function learningSelect(student: TeachingRosterStudent) {
		if (readOnly) {
			return (
				<span className="text-xs text-ink-secondary">
					{student.learningExperience
						? LEARNING_EXPERIENCE_SHORT_NAME[student.learningExperience]
						: 'Chưa chọn'}
				</span>
			);
		}
		return (
			<select
				aria-label={`Phong cách học của ${student.studentCode}`}
				className="mc-input min-h-8 text-xs"
				value={student.learningExperience ?? ''}
				onChange={(event) =>
					void updateLearningExperience(
						student.enrollmentId,
						(event.target.value || null) as LearningExperienceChoice | null,
					)
				}
			>
				<option value="">Chưa chọn</option>
				<option value="CHALLENGE">{LEARNING_EXPERIENCE_SHORT_NAME.CHALLENGE}</option>
				<option value="SUPPORT">{LEARNING_EXPERIENCE_SHORT_NAME.SUPPORT}</option>
			</select>
		);
	}

	async function withdraw(student: TeachingRosterStudent) {
		const ok = await confirm({
			title: 'Xoá sinh viên khỏi lớp',
			description: `Xoá ${student.familyName} ${student.givenName} (${student.studentCode}) khỏi lớp? Sinh viên sẽ chuyển sang trạng thái Đã rút và vẫn còn trong lịch sử lớp.`,
			confirmLabel: 'Xoá khỏi lớp',
			tone: 'danger',
		});
		if (!ok) return;
		setError(null);
		try {
			await teachingApi(`/api/admin/teaching/enrollments/${student.enrollmentId}`, {
				method: 'DELETE',
			});
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không thể xoá sinh viên khỏi lớp');
		}
	}

	async function restore(student: TeachingRosterStudent) {
		const ok = await confirm({
			title: 'Thêm lại sinh viên',
			description: `Thêm lại ${student.familyName} ${student.givenName} (${student.studentCode}) vào lớp? Điểm danh, CP và tutorial cũ được giữ nguyên. Tuần nào đã chốt trong lúc sinh viên rút sẽ tính là vắng.`,
			confirmLabel: 'Thêm lại',
		});
		if (!ok) return;
		setError(null);
		try {
			await teachingApi(`/api/admin/teaching/enrollments/${student.enrollmentId}`, {
				method: 'PATCH',
				body: JSON.stringify({ status: 'ACTIVE' }),
			});
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không thể thêm lại sinh viên');
		}
	}

	function beginEdit(student: TeachingRosterStudent) {
		setError(null);
		setEditing({
			enrollmentId: student.enrollmentId,
			studentCode: student.studentCode,
			orderNo: String(student.orderNo),
			familyName: student.familyName,
			givenName: student.givenName,
			homeClassCode: student.homeClassCode,
			majorName: student.majorName,
			dateOfBirth: student.dateOfBirth ?? '',
		});
	}

	async function saveEdit() {
		if (!editing || savingEdit) return;
		setSavingEdit(true);
		setError(null);
		try {
			await teachingApi(`/api/admin/teaching/enrollments/${editing.enrollmentId}`, {
				method: 'PATCH',
				body: JSON.stringify({
					orderNo: Number(editing.orderNo),
					familyName: editing.familyName,
					givenName: editing.givenName,
					homeClassCode: editing.homeClassCode,
					majorName: editing.majorName,
					dateOfBirth: editing.dateOfBirth || null,
				}),
			});
			setEditing(null);
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không thể lưu thông tin sinh viên');
		} finally {
			setSavingEdit(false);
		}
	}

	return (
		<>
			<div className="mt-4 space-y-4">
				<div className="mc-surface flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
					<div>
						<h2 className="flex items-center gap-2 text-base font-semibold text-ink">
							<TeachingIcon name="students" size={18} /> Danh sách sinh viên
						</h2>
						<p className="mc-meta mt-0.5 text-xs">
							{isAdmin
								? 'Bổ sung sinh viên bằng nhập tay, dán bảng, CSV mẫu hoặc Excel. Nhấn Sửa để chỉnh hồ sơ trong ngăn kéo bên phải.'
								: readOnly
									? 'Danh sách và phong cách học của sinh viên.'
									: 'Đổi phong cách học của sinh viên tại đây. Admin quản lý danh sách và hồ sơ.'}
						</p>
					</div>
					{isAdmin ? (
						<StudioButton onClick={() => setAddOpen((open) => !open)}>
							{addOpen ? 'Đóng khung bổ sung' : 'Bổ sung sinh viên'}
						</StudioButton>
					) : null}
				</div>

				{addOpen ? (
					<div className="mc-surface p-4">
						<StudentIntakeWorkspace
							classId={classId}
							tutorials={tutorials}
							onCommitted={(result) => {
								setImportMessage(
									`Đã thêm ${result.addedCount}, tái kích hoạt ${result.reactivatedCount}, bổ sung ${result.filledCount}, cập nhật ${result.updatedCount}, bỏ qua ${result.skippedCount}.`,
								);
								setAddOpen(false);
								router.refresh();
							}}
						/>
					</div>
				) : null}

				{importMessage ? (
					<p className="mc-banner" data-tone="ok">
						{importMessage}
					</p>
				) : null}
				{error ? (
					<p className="mc-banner" data-tone="error">
						{error}
					</p>
				) : null}

				<div className="teaching-roster-toolbar mc-surface flex flex-wrap items-center gap-2.5 p-3">
					<label className="min-w-52 flex-1 sm:max-w-xs">
						<span className="sr-only">Tìm sinh viên</span>
						<input
							type="search"
							className="mc-input w-full"
							value={query}
							onChange={(event) => setQuery(event.target.value)}
							placeholder="Tìm tên, MSV, mã lớp hoặc ngành…"
						/>
					</label>
					<div
						className="teaching-segmented overflow-x-auto"
						role="group"
						aria-label="Lọc trạng thái"
					>
						{STATUS_OPTIONS.map((option) => (
							<button
								key={option.id}
								type="button"
								className="mc-button shrink-0"
								data-active={statusFilter === option.id}
								aria-pressed={statusFilter === option.id}
								onClick={() => setStatusFilter(option.id)}
							>
								{option.label} {counts[option.id]}
							</button>
						))}
					</div>
					{tutorials.length > 0 ? (
						<label>
							<span className="sr-only">Lọc tutorial</span>
							<select
								className="mc-input"
								value={tutorialFilter}
								onChange={(event) => setTutorialFilter(event.target.value)}
							>
								<option value="all">Tất cả tutorial</option>
								{counts.unassigned > 0 ? (
									<option value="unassigned">Chưa phân tutorial ({counts.unassigned})</option>
								) : null}
								{tutorials.map((tutorial) => (
									<option key={tutorial.id} value={tutorial.id}>
										{tutorial.code}
									</option>
								))}
							</select>
						</label>
					) : null}
					<span className="mc-meta ml-auto tabular-nums text-xs">
						{filteredStudents.length}/{students.length} sinh viên
					</span>
				</div>

				<div className="teaching-roster-table mc-surface overflow-x-auto">
					<table className="mc-data-table w-full text-sm">
						<thead>
							<tr>
								<th className="w-12 whitespace-nowrap">STT</th>
								<th className="whitespace-nowrap">Mã SV</th>
								<th className="whitespace-nowrap">Họ và tên</th>
								<th className="whitespace-nowrap">Lớp · Ngành</th>
								{isAdmin ? <th className="whitespace-nowrap">Ngày sinh</th> : null}
								<th className="whitespace-nowrap">Từ tuần</th>
								<th className="whitespace-nowrap">Tutorial</th>
								<th className="whitespace-nowrap">Phong cách học</th>
								{isAdmin ? <th className="w-1 whitespace-nowrap text-right">Thao tác</th> : null}
							</tr>
						</thead>
						<tbody>
							{filteredStudents.length === 0 ? (
								<tr>
									<td
										colSpan={isAdmin ? 9 : 7}
										className="p-8 text-center text-sm text-ink-secondary"
									>
										Không tìm thấy sinh viên phù hợp.
									</td>
								</tr>
							) : (
								filteredStudents.map((student) => (
									<tr
										key={student.enrollmentId}
										className={student.status === 'WITHDRAWN' ? 'opacity-65' : undefined}
									>
										<td className="mc-num whitespace-nowrap text-ink-secondary">
											{student.orderNo}
										</td>
										<td className="mc-num whitespace-nowrap font-medium text-ink">
											{student.studentCode}
										</td>
										<td className="whitespace-nowrap">
											<div className="flex items-center gap-2">
												<span className="font-semibold text-ink">
													{student.familyName} {student.givenName}
												</span>
												{student.status === 'WITHDRAWN' ? (
													<span className="teaching-status text-xs" data-tone="muted">
														Đã rút
													</span>
												) : null}
											</div>
										</td>
										<td className="min-w-44">
											<div className="text-xs font-medium text-ink">
												{student.homeClassCode || '—'}
											</div>
											{student.majorName ? (
												<div
													className="max-w-56 truncate text-xs text-ink-secondary"
													title={student.majorName}
												>
													{student.majorName}
												</div>
											) : null}
										</td>
										{isAdmin ? (
											<td
												className="mc-num whitespace-nowrap text-xs text-ink-secondary"
												title={
													student.dateOfBirth
														? 'Mật khẩu chọn phong cách học: ddmmyyyy'
														: 'Chưa có ngày sinh — sinh viên vào LE trực tiếp'
												}
											>
												{formatDob(student.dateOfBirth)}
											</td>
										) : null}
										<td className="whitespace-nowrap">
											{isAdmin ? (
												<input
													type="number"
													min={1}
													max={40}
													aria-label={`Tuần bắt đầu học của ${student.studentCode}`}
													className="mc-input min-h-8 w-14 px-2 text-center text-xs tabular-nums"
													defaultValue={student.enrolledFromWeek}
													onBlur={(event) => {
														const next = Number(event.target.value);
														if (!Number.isInteger(next) || next === student.enrolledFromWeek)
															return;
														setError(null);
														void teachingApi(
															`/api/admin/teaching/enrollments/${student.enrollmentId}`,
															{
																method: 'PATCH',
																body: JSON.stringify({ enrolledFromWeek: next }),
															},
														)
															.then(() => router.refresh())
															.catch((err: unknown) => {
																setError(
																	err instanceof Error
																		? err.message
																		: 'Không thể cập nhật tuần bắt đầu học',
																);
															});
													}}
												/>
											) : (
												<span className="mc-num">{student.enrolledFromWeek}</span>
											)}
										</td>
										<td className="whitespace-nowrap">
											{isAdmin ? (
												<select
													aria-label={`Tutorial cho ${student.studentCode}`}
													className="mc-input min-h-8 text-xs"
													value={student.tutorialClassId ?? ''}
													onChange={(event) =>
														assignTutorial(student.enrollmentId, event.target.value)
													}
												>
													<option value="">Chưa phân</option>
													{tutorials.map((tutorial) => (
														<option key={tutorial.id} value={tutorial.id}>
															{tutorial.code}
														</option>
													))}
												</select>
											) : (
												(tutorials.find((tutorial) => tutorial.id === student.tutorialClassId)
													?.code ?? '—')
											)}
										</td>
										<td className="whitespace-nowrap">{learningSelect(student)}</td>
										{isAdmin ? (
											<td className="whitespace-nowrap text-right">
												{student.status === 'ACTIVE' ? (
													<div className="inline-flex items-center justify-end gap-1.5">
														<button
															type="button"
															className="mc-button mc-button-secondary min-h-8 px-2.5 text-xs"
															onClick={() => beginEdit(student)}
														>
															Sửa
														</button>
														<button
															type="button"
															className="inline-flex min-h-8 items-center rounded-[var(--mc-r-sm)] px-2.5 text-xs font-semibold text-error transition-colors hover:bg-error-subtle"
															onClick={() => void withdraw(student)}
														>
															Xoá khỏi lớp
														</button>
													</div>
												) : (
													<button
														type="button"
														className="mc-button mc-button-secondary min-h-8 px-2.5 text-xs"
														onClick={() => void restore(student)}
													>
														Thêm lại
													</button>
												)}
											</td>
										) : null}
									</tr>
								))
							)}
						</tbody>
					</table>
				</div>

				<div className="teaching-roster-cards">
					{filteredStudents.map((student) => (
						<article key={student.enrollmentId} className="teaching-roster-card mc-surface">
							<div className="flex items-start justify-between gap-3">
								<div className="min-w-0">
									<p className="mc-num text-xs font-semibold text-accent">{student.studentCode}</p>
									<h3 className="mt-1 truncate text-base font-semibold text-ink">
										{student.familyName} {student.givenName}
									</h3>
									<p className="mt-1 text-xs text-ink-secondary">
										{student.homeClassCode || 'Chưa có mã lớp'} ·{' '}
										{student.majorName || 'Chưa có ngành'}
									</p>
								</div>
								<span
									className="teaching-status"
									data-tone={student.status === 'ACTIVE' ? 'ok' : 'muted'}
								>
									{student.status === 'ACTIVE' ? 'Đang học' : 'Đã rút'}
								</span>
							</div>
							<div className="mt-3 grid grid-cols-2 gap-2 text-xs text-ink-secondary">
								<span>
									Tutorial{' '}
									<strong className="block text-ink">
										{tutorials.find((tutorial) => tutorial.id === student.tutorialClassId)?.code ??
											'Chưa phân'}
									</strong>
								</span>
								<span>
									Học từ tuần <strong className="block text-ink">{student.enrolledFromWeek}</strong>
								</span>
							</div>
							<div className="mt-3">
								{readOnly ? (
									<span className="text-xs text-ink-secondary">Phong cách học: </span>
								) : null}
								{learningSelect(student)}
							</div>
							<div className="mt-3 flex justify-end gap-2">
								{isAdmin && student.status === 'ACTIVE' ? (
									<>
										<StudioButton variant="secondary" size="sm" onClick={() => beginEdit(student)}>
											Sửa
										</StudioButton>
										<StudioButton variant="danger" size="sm" onClick={() => void withdraw(student)}>
											Xoá khỏi lớp
										</StudioButton>
									</>
								) : isAdmin ? (
									<StudioButton variant="secondary" size="sm" onClick={() => void restore(student)}>
										Thêm lại
									</StudioButton>
								) : null}
							</div>
						</article>
					))}
					{filteredStudents.length === 0 ? (
						<p className="mc-surface p-6 text-center text-sm text-ink-secondary">
							Không tìm thấy sinh viên phù hợp.
						</p>
					) : null}
				</div>

				<Sheet
					open={Boolean(editing)}
					onClose={() => {
						if (!savingEdit) setEditing(null);
					}}
					title={editing ? `Sửa thông tin · ${editing.studentCode}` : 'Sửa thông tin sinh viên'}
				>
					{editing ? (
						<form
							className="grid gap-3 md:grid-cols-2"
							onSubmit={(event) => {
								event.preventDefault();
								void saveEdit();
							}}
						>
							{error ? (
								<p
									role="alert"
									tabIndex={-1}
									ref={(node) => {
										node?.focus();
									}}
									className="text-sm text-error md:col-span-2"
								>
									{error}
								</p>
							) : null}
							<label className="text-xs font-semibold">
								STT
								<input
									className="mc-input mt-1 w-full"
									type="number"
									min={1}
									value={editing.orderNo}
									onChange={(event) => setEditing({ ...editing, orderNo: event.target.value })}
								/>
							</label>
							<label className="text-xs font-semibold">
								Ngày sinh
								<input
									className="mc-input mt-1 w-full"
									type="date"
									value={editing.dateOfBirth}
									onChange={(event) => setEditing({ ...editing, dateOfBirth: event.target.value })}
								/>
							</label>
							<label className="text-xs font-semibold">
								Họ lót
								<input
									className="mc-input mt-1 w-full"
									value={editing.familyName}
									onChange={(event) => setEditing({ ...editing, familyName: event.target.value })}
								/>
							</label>
							<label className="text-xs font-semibold">
								Tên
								<input
									className="mc-input mt-1 w-full"
									value={editing.givenName}
									onChange={(event) => setEditing({ ...editing, givenName: event.target.value })}
								/>
							</label>
							<label className="text-xs font-semibold">
								Mã lớp
								<input
									className="mc-input mt-1 w-full"
									value={editing.homeClassCode}
									onChange={(event) =>
										setEditing({ ...editing, homeClassCode: event.target.value })
									}
								/>
							</label>
							<label className="text-xs font-semibold">
								Ngành
								<input
									className="mc-input mt-1 w-full"
									value={editing.majorName}
									onChange={(event) => setEditing({ ...editing, majorName: event.target.value })}
								/>
							</label>
							<div className="flex justify-end gap-2 pt-2 md:col-span-2">
								<StudioButton
									variant="quiet"
									type="button"
									disabled={savingEdit}
									onClick={() => setEditing(null)}
								>
									Hủy
								</StudioButton>
								<StudioButton type="submit" disabled={savingEdit}>
									{savingEdit ? 'Đang lưu…' : 'Lưu'}
								</StudioButton>
							</div>
						</form>
					) : null}
				</Sheet>
			</div>
			{dialog}
		</>
	);
}
