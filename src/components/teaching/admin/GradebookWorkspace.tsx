'use client';

import { useAdminConfirm } from '@/components/admin/useAdminConfirm';
import { useEffect, useMemo, useRef, useState } from 'react';

import { McIcon } from '@/components/workspace/ui';
import { Toast } from '@/components/ui/Dialog';
import type { GroupNumbersByTutorial, TeachingGradebook } from '@/features/teaching/types';
import type { SessionLifecycleAction } from '@/features/teaching/schemas';

import { useTeachingAdmin, useTeachingReadOnly } from '../TeachingAccess';
import { AttendanceGrid } from './AttendanceGrid';
import { ParticipationGrid } from './ParticipationGrid';
import { TeachingToolbar } from '../ui/TeachingElements';
import { TutorialSwitcher } from './TutorialSwitcher';
import { mutationKey, useGradebookMutations } from './useGradebookMutations';
import { useTeachingWorkspacePending } from './TeachingWorkspacePending';

type GradebookView = 'attendance' | 'participation';
export function GradebookWorkspace({
	initial,
	initialView = 'attendance',
	groupNumbersByTutorial,
	initialWeek = null,
	initialTutorialId,
}: {
	initial: TeachingGradebook;
	initialView?: GradebookView;
	groupNumbersByTutorial?: GroupNumbersByTutorial;
	initialWeek?: number | null;
	initialTutorialId?: string;
}) {
	const pending = useTeachingWorkspacePending();
	const {
		gradebook,
		persistMark,
		persistBatchMarks,
		persistParticipation,
		persistGift,
		assignTutorial,
		setAttendanceOpen,
		setAttendanceLifecycle,
		setParticipationOpen,
		setParticipationLifecycle,
		updateSessionDate,
		sessionDateStates,
		togglingSessionId,
		toast,
		setToast,
		isSaving,
		hasSaveError,
		saveStates,
		retryMark,
	} = useGradebookMutations(initial, pending?.holdUntil);
	const isAdmin = useTeachingAdmin();
	const readOnly = useTeachingReadOnly();
	const { confirm, dialog } = useAdminConfirm();
	const searchInputRef = useRef<HTMLInputElement>(null);
	const [tutorialId, setTutorialId] = useState(
		initialTutorialId && initial.tutorials.some((tutorial) => tutorial.id === initialTutorialId)
			? initialTutorialId
			: (initial.tutorials[0]?.id ?? ''),
	);
	const groupNumberByEnrollment = useMemo(() => {
		if (!groupNumbersByTutorial) return undefined;
		if (!tutorialId) return {};
		return groupNumbersByTutorial[tutorialId] ?? {};
	}, [groupNumbersByTutorial, tutorialId]);
	const [query, setQuery] = useState('');
	const [chosenFilter, setQuickFilter] = useState<'all' | 'risk' | 'gifted' | 'zero_cp'>('all');
	const [groupFilter, setGroupFilter] = useState<string>('');
	const [selectedWeek, setSelectedWeek] = useState<number | null>(
		initialWeek ?? pending?.week ?? null,
	);
	const [batchBusy, setBatchBusy] = useState(false);
	const view = initialView;

	function selectWeek(weekNumber: number) {
		setSelectedWeek(weekNumber);
		pending?.setWeek(weekNumber);
	}

	const tutorialSessions = useMemo(
		() =>
			gradebook.sessions.filter((session) => !tutorialId || session.tutorialClassId === tutorialId),
		[gradebook.sessions, tutorialId],
	);
	const tutorialStudents = useMemo(
		() =>
			gradebook.students.filter((student) => !tutorialId || student.tutorialClassId === tutorialId),
		[gradebook.students, tutorialId],
	);
	const distinctGroups = useMemo(() => {
		if (!groupNumberByEnrollment) return [];
		const nums = new Set<number>();
		for (const student of tutorialStudents) {
			const groupNo = groupNumberByEnrollment[student.enrollmentId];
			if (groupNo != null) nums.add(groupNo);
		}
		return Array.from(nums).sort((a, b) => a - b);
	}, [groupNumberByEnrollment, tutorialStudents]);
	const riskCount = useMemo(
		() =>
			tutorialStudents.filter(
				(student) => student.cp.riskLevel === 'AT_RISK' || student.cp.riskLevel === 'BANNED',
			).length,
		[tutorialStudents],
	);
	const giftedCount = useMemo(
		() => tutorialStudents.filter((student) => student.giftCount > 0).length,
		[tutorialStudents],
	);
	const zeroCpCount = useMemo(
		() => tutorialStudents.filter((student) => student.cp.cp === 0).length,
		[tutorialStudents],
	);
	/** A filter whose last student left has no button to switch it off, so it stops applying. */
	const filterCount = { all: 1, risk: riskCount, gifted: giftedCount, zero_cp: zeroCpCount };
	const quickFilter = filterCount[chosenFilter] > 0 ? chosenFilter : 'all';
	const students = useMemo(() => {
		const q = query
			.trim()
			.toLowerCase()
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.replace(/đ/g, 'd');
		return tutorialStudents.filter((student) => {
			if (
				q &&
				!`${student.studentCode} ${student.familyName} ${student.givenName}`
					.toLowerCase()
					.normalize('NFD')
					.replace(/[\u0300-\u036f]/g, '')
					.replace(/đ/g, 'd')
					.includes(q)
			) {
				return false;
			}
			if (view === 'attendance') {
				if (
					quickFilter === 'risk' &&
					student.cp.riskLevel !== 'AT_RISK' &&
					student.cp.riskLevel !== 'BANNED'
				) {
					return false;
				}
				if (groupFilter && groupNumberByEnrollment) {
					const groupNo = groupNumberByEnrollment[student.enrollmentId];
					if (groupFilter === 'unassigned') {
						if (groupNo != null) return false;
					} else if (String(groupNo ?? '') !== groupFilter) {
						return false;
					}
				}
			} else {
				if (quickFilter === 'gifted' && student.giftCount === 0) return false;
				if (quickFilter === 'zero_cp' && student.cp.cp > 0) return false;
			}
			return true;
		});
	}, [query, tutorialStudents, view, quickFilter, groupFilter, groupNumberByEnrollment]);
	const activeOpenAttendanceSession = useMemo(() => {
		if (view !== 'attendance') return null;
		const openSessions = tutorialSessions.filter(
			(session) => !session.isCancelled && session.attendanceOpen,
		);
		if (openSessions.length === 0) return null;
		if (selectedWeek) {
			const matching = openSessions.find((session) => session.weekNumber === selectedWeek);
			if (matching) return matching;
		}
		return openSessions[openSessions.length - 1] ?? null;
	}, [view, tutorialSessions, selectedWeek]);
	const openSessionStats = useMemo(() => {
		if (!activeOpenAttendanceSession) return null;
		const eligible = tutorialStudents.filter(
			(student) =>
				student.status === 'ACTIVE' &&
				student.enrolledFromWeek <= activeOpenAttendanceSession.weekNumber,
		);
		let presentCount = 0;
		let lateCount = 0;
		let absentCount = 0;
		const unmarked: typeof eligible = [];
		for (const student of eligible) {
			const mark = student.marks[activeOpenAttendanceSession.id];
			if (!mark) {
				unmarked.push(student);
			} else if (mark.status === 'PRESENT' || mark.status === 'MAKEUP') {
				presentCount += 1;
			} else if (mark.status === 'LATE') {
				lateCount += 1;
			} else {
				absentCount += 1;
			}
		}
		return {
			eligibleCount: eligible.length,
			markedCount: eligible.length - unmarked.length,
			presentCount,
			lateCount,
			absentCount,
			unmarked,
		};
	}, [activeOpenAttendanceSession, tutorialStudents]);
	const unassignedCount = useMemo(
		() =>
			gradebook.students.filter(
				(student) => student.status === 'ACTIVE' && !student.tutorialClassId,
			).length,
		[gradebook.students],
	);

	async function markRemainingPresent() {
		if (!activeOpenAttendanceSession || !openSessionStats || openSessionStats.unmarked.length === 0)
			return;
		setBatchBusy(true);
		try {
			await persistBatchMarks(
				activeOpenAttendanceSession.id,
				openSessionStats.unmarked.map((student) => ({
					enrollmentId: student.enrollmentId,
					status: 'PRESENT' as const,
					note: '',
				})),
			);
		} finally {
			setBatchBusy(false);
		}
	}

	useEffect(() => {
		function onKeyDown(event: KeyboardEvent) {
			if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
			const target = event.target as HTMLElement | null;
			if (
				target &&
				(target.tagName === 'INPUT' ||
					target.tagName === 'TEXTAREA' ||
					target.tagName === 'SELECT' ||
					target.isContentEditable)
			) {
				return;
			}
			event.preventDefault();
			searchInputRef.current?.focus();
		}
		window.addEventListener('keydown', onKeyDown);
		return () => window.removeEventListener('keydown', onKeyDown);
	}, []);

	async function requestLifecycle(
		kind: 'attendance' | 'participation',
		sessionId: string,
		action: SessionLifecycleAction,
	) {
		const session = gradebook.sessions.find((item) => item.id === sessionId);
		if (!session) return;
		if (action === 'finalize' || action === 'unfinalize') {
			const eligible = tutorialStudents.filter(
				(student) => student.status === 'ACTIVE' && student.enrolledFromWeek <= session.weekNumber,
			);
			const marked = eligible.filter((student) =>
				kind === 'attendance'
					? Boolean(student.marks[sessionId])
					: Boolean(student.participation[sessionId]),
			).length;
			const remaining = Math.max(0, eligible.length - marked);
			const message =
				action === 'finalize'
					? kind === 'attendance'
						? `Chốt điểm danh tuần ${session.weekNumber}? ${marked}/${eligible.length} sinh viên đã có trạng thái; ${remaining} ô trống sẽ thành Vắng không phép.`
						: `Chốt CP tuần ${session.weekNumber}? ${marked}/${eligible.length} sinh viên đã được chấm; ${remaining} sinh viên còn lại sẽ nhận 0 CP.`
					: `Mở lại ${kind === 'attendance' ? 'điểm danh' : 'chấm CP'} tuần ${session.weekNumber}? Điểm tuần này sẽ tạm thời không được tính và không hiển thị công khai.`;
			const ok = await confirm({
				title: action === 'finalize' ? 'Chốt tuần' : 'Mở lại tuần',
				description: message,
				confirmLabel: action === 'finalize' ? 'Chốt' : 'Mở lại',
			});
			if (!ok) return;
		}
		try {
			const task =
				kind === 'attendance'
					? setAttendanceLifecycle(sessionId, action)
					: setParticipationLifecycle(sessionId, action);
			pending?.holdUntil(
				task.catch(() => {}),
				`lifecycle:${sessionId}`,
			);
			await task;
		} catch {
			// The mutation hook already exposes the failure and retry state in the workspace.
		}
	}

	useEffect(() => {
		if (!isSaving && !hasSaveError) return;
		const warnBeforeLeaving = (event: BeforeUnloadEvent) => {
			event.preventDefault();
			event.returnValue = '';
		};
		window.addEventListener('beforeunload', warnBeforeLeaving);
		return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
	}, [isSaving, hasSaveError]);

	useEffect(() => {
		if (!toast) return;
		const timer = window.setTimeout(() => setToast(''), 3200);
		return () => window.clearTimeout(timer);
	}, [setToast, toast]);

	return (
		<>
			<div className="mc-gradebook-workspace flex min-h-0 flex-1 flex-col space-y-3">
				<TeachingToolbar>
					{gradebook.tutorials.length > 1 ? (
						<TutorialSwitcher
							tutorials={gradebook.tutorials}
							value={tutorialId}
							onChange={(id) => {
								setTutorialId(id);
								setSelectedWeek(null);
								setGroupFilter('');
								const params = new URLSearchParams(window.location.search);
								if (id) params.set('tutorial', id);
								else params.delete('tutorial');
								window.history.replaceState(
									null,
									'',
									`${window.location.pathname}?${params.toString()}`,
								);
							}}
						/>
					) : null}
					<label className="inline-flex items-center gap-2 text-xs text-ink-secondary">
						<span>Tuần</span>
						<select
							aria-label="Chọn tuần trên bảng"
							className="mc-input"
							value={selectedWeek ?? ''}
							onChange={(event) => {
								const value = event.target.value ? Number(event.target.value) : null;
								if (value === null) {
									setSelectedWeek(null);
									pending?.setWeek(undefined);
								} else selectWeek(value);
								const params = new URLSearchParams(window.location.search);
								if (value === null) params.delete('week');
								else params.set('week', String(value));
								window.history.replaceState(
									null,
									'',
									`${window.location.pathname}?${params.toString()}`,
								);
							}}
						>
							<option value="">Tất cả</option>
							{Array.from({ length: gradebook.class.totalWeeks }, (_, index) => (
								<option key={index + 1} value={index + 1}>
									Tuần {index + 1}
								</option>
							))}
						</select>
					</label>
					<label className="teaching-toolbar-search relative">
						<span className="sr-only">Tìm theo tên hoặc mã sinh viên</span>
						<input
							ref={searchInputRef}
							value={query}
							onChange={(event) => setQuery(event.target.value)}
							placeholder="Tìm tên hoặc MSV (/)"
							className="mc-student-code-search pr-7"
						/>
						{query ? (
							<button
								type="button"
								aria-label="Xóa từ khóa tìm kiếm"
								onClick={() => setQuery('')}
								className="absolute right-1.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded text-ink-tertiary hover:bg-surface-hover hover:text-ink"
							>
								<McIcon name="close" size={14} />
							</button>
						) : null}
					</label>
					{view === 'attendance' ? (
						<>
							{riskCount > 0 ? (
								<div
									className="flex items-center gap-1"
									role="group"
									aria-label="Lọc nhanh điểm danh"
								>
									<button
										type="button"
										className="teaching-filter-pill"
										data-active={quickFilter === 'all'}
										aria-pressed={quickFilter === 'all'}
										onClick={() => setQuickFilter('all')}
									>
										Tất cả
									</button>
									<button
										type="button"
										className="teaching-filter-pill"
										data-tone="warning"
										data-active={quickFilter === 'risk'}
										aria-pressed={quickFilter === 'risk'}
										onClick={() => setQuickFilter(quickFilter === 'risk' ? 'all' : 'risk')}
									>
										Cảnh báo ({riskCount})
									</button>
								</div>
							) : null}
							{distinctGroups.length > 1 ? (
								<label className="inline-flex items-center gap-1.5 text-xs text-ink-secondary">
									<span className="sr-only">Lọc theo nhóm</span>
									<select
										aria-label="Lọc theo nhóm"
										className="mc-input"
										value={groupFilter}
										onChange={(event) => setGroupFilter(event.target.value)}
									>
										<option value="">Tất cả nhóm</option>
										{distinctGroups.map((groupNo) => (
											<option key={groupNo} value={String(groupNo)}>
												Nhóm {groupNo}
											</option>
										))}
										<option value="unassigned">Chưa có nhóm</option>
									</select>
								</label>
							) : null}
						</>
					) : giftedCount > 0 || zeroCpCount > 0 ? (
						<div className="flex items-center gap-1" role="group" aria-label="Lọc nhanh điểm CP">
							<button
								type="button"
								className="teaching-filter-pill"
								data-active={quickFilter === 'all'}
								aria-pressed={quickFilter === 'all'}
								onClick={() => setQuickFilter('all')}
							>
								Tất cả
							</button>
							{giftedCount > 0 ? (
								<button
									type="button"
									className="teaching-filter-pill"
									data-tone="warning"
									data-active={quickFilter === 'gifted'}
									aria-pressed={quickFilter === 'gifted'}
									onClick={() => setQuickFilter(quickFilter === 'gifted' ? 'all' : 'gifted')}
								>
									Có Gift ({giftedCount})
								</button>
							) : null}
							{zeroCpCount > 0 ? (
								<button
									type="button"
									className="teaching-filter-pill"
									data-active={quickFilter === 'zero_cp'}
									aria-pressed={quickFilter === 'zero_cp'}
									onClick={() => setQuickFilter(quickFilter === 'zero_cp' ? 'all' : 'zero_cp')}
								>
									Chưa có CP ({zeroCpCount})
								</button>
							) : null}
						</div>
					) : null}
					<div className="teaching-toolbar-summary">
						<span className="tabular-nums">
							{students.length === tutorialStudents.length
								? `${students.length} sinh viên`
								: `${students.length}/${tutorialStudents.length} sinh viên`}
						</span>
						{isSaving || hasSaveError ? (
							<span
								className="mc-save-status"
								data-tone={hasSaveError ? 'error' : 'saving'}
								aria-live="polite"
							>
								{hasSaveError ? 'Có lỗi cần thử lại' : 'Đang lưu…'}
							</span>
						) : null}
						{unassignedCount > 0 ? (
							<a className="mc-unassigned-hint" href="#teaching-students">
								{unassignedCount} sinh viên chưa phân tutorial
							</a>
						) : null}
					</div>
				</TeachingToolbar>

				{activeOpenAttendanceSession && openSessionStats && !readOnly ? (
					<div
						role="region"
						aria-label="Phiên điểm danh đang mở"
						className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-accent/25 bg-accent-subtle/60 px-3.5 py-2 text-xs"
					>
						<div className="flex flex-wrap items-center gap-2 text-ink">
							<span className="inline-block h-2 w-2 rounded-full bg-accent" aria-hidden="true" />
							<strong className="font-semibold text-accent">
								Tuần {activeOpenAttendanceSession.weekNumber} đang mở
							</strong>
							<span className="text-ink-secondary tabular-nums">
								· {openSessionStats.markedCount}/{openSessionStats.eligibleCount} đã chấm (
								{openSessionStats.presentCount} có mặt
								{openSessionStats.lateCount > 0 ? `, ${openSessionStats.lateCount} muộn` : ''}
								{openSessionStats.absentCount > 0 ? `, ${openSessionStats.absentCount} vắng` : ''})
							</span>
						</div>
						<div className="flex flex-wrap items-center gap-2">
							{openSessionStats.unmarked.length > 0 ? (
								<button
									type="button"
									disabled={batchBusy || togglingSessionId === activeOpenAttendanceSession.id}
									onClick={() => void markRemainingPresent()}
									className="inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-accent px-3 py-1 text-xs font-semibold text-paper transition-colors hover:bg-accent-hover disabled:opacity-60"
								>
									<McIcon name="check_circle" size={14} />
									<span>
										{batchBusy
											? 'Đang đánh dấu…'
											: `Đánh dấu ${openSessionStats.unmarked.length} SV còn lại Có mặt`}
									</span>
								</button>
							) : null}
							<button
								type="button"
								disabled={batchBusy || togglingSessionId === activeOpenAttendanceSession.id}
								onClick={() =>
									void requestLifecycle('attendance', activeOpenAttendanceSession.id, 'finalize')
								}
								className="teaching-icon-button min-h-8 px-2.5 text-xs font-semibold"
							>
								<McIcon name="verified" size={14} />
								<span>Chốt tuần {activeOpenAttendanceSession.weekNumber}</span>
							</button>
						</div>
					</div>
				) : null}

				{unassignedCount > 0 ? (
					<div id="teaching-students" className="mc-inline-warning" role="status">
						<span>{unassignedCount} sinh viên chưa có tutorial.</span>
						{isAdmin && gradebook.tutorials.length > 0
							? gradebook.students
									.filter((student) => student.status === 'ACTIVE' && !student.tutorialClassId)
									.slice(0, 3)
									.map((student) => (
										<label key={student.enrollmentId} className="inline-flex items-center gap-1.5">
											<span className="mc-num text-xs">{student.studentCode}</span>
											<select
												aria-label={`Phân tutorial cho ${student.studentCode}`}
												className="h-7 rounded border border-mc-rule bg-paper px-1 text-xs"
												defaultValue=""
												onChange={(event) => {
													if (event.target.value)
														void assignTutorial(student.enrollmentId, event.target.value);
												}}
											>
												<option value="" disabled>
													Chọn nhóm
												</option>
												{gradebook.tutorials.map((tutorial) => (
													<option key={tutorial.id} value={tutorial.id}>
														{tutorial.code}
													</option>
												))}
											</select>
										</label>
									))
							: null}
					</div>
				) : null}

				<div className="mc-gradebook-surface mc-surface flex min-h-0 flex-1 flex-col overflow-hidden">
					{view === 'attendance' ? (
						<AttendanceGrid
							students={students}
							readOnly={readOnly}
							sessions={tutorialSessions}
							totalWeeks={gradebook.class.totalWeeks}
							attendanceMaxPoints={gradebook.policy.attendanceMaxPoints}
							selectedWeek={selectedWeek}
							groupNumberByEnrollment={groupNumberByEnrollment}
							publicCompact
							scrollMode="contained"
							showEligibilityColumn={false}
							onWeekSelect={selectWeek}
							onMarkChange={persistMark}
							onSessionToggle={(sessionId, open) => {
								void setAttendanceOpen(sessionId, open);
							}}
							onSessionLifecycle={(sessionId, action) => {
								requestLifecycle('attendance', sessionId, action);
							}}
							onSessionDateChange={(session, heldOn) => {
								selectWeek(session.weekNumber);
								const task = updateSessionDate(session.id, heldOn);
								pending?.holdUntil(task, `session-date:${session.id}`);
								return task;
							}}
							sessionDateSaveState={(sessionId) => sessionDateStates[sessionId]}
							togglingSessionId={togglingSessionId}
							saveState={(enrollmentId, sessionId) =>
								saveStates[mutationKey('attendance', enrollmentId, sessionId)]
							}
							onRetry={(enrollmentId, sessionId) =>
								retryMark(enrollmentId, sessionId, 'attendance')
							}
						/>
					) : (
						<ParticipationGrid
							students={students}
							readOnly={readOnly}
							sessions={tutorialSessions}
							totalWeeks={gradebook.class.totalWeeks}
							attendanceMaxPoints={gradebook.policy.attendanceMaxPoints}
							cpMaxPoints={gradebook.policy.cpMaxPoints}
							giftDeductionPoints={
								gradebook.policy.giftDeductionPoints ?? gradebook.class.giftDeductionPoints
							}
							selectedWeek={selectedWeek}
							publicCompact
							scrollMode="contained"
							onWeekSelect={selectWeek}
							onParticipationChange={persistParticipation}
							onGiftChange={(enrollmentId, delta) => persistGift({ enrollmentId, delta })}
							onSessionToggle={(sessionId, open) => {
								void setParticipationOpen(sessionId, open);
							}}
							onSessionLifecycle={(sessionId, action) => {
								requestLifecycle('participation', sessionId, action);
							}}
							togglingSessionId={togglingSessionId}
							saveState={(enrollmentId, sessionId) =>
								saveStates[mutationKey('participation', enrollmentId, sessionId)]
							}
							onRetry={(enrollmentId, sessionId) =>
								retryMark(enrollmentId, sessionId, 'participation')
							}
						/>
					)}
				</div>

				<Toast
					message={toast}
					visible={Boolean(toast)}
					onDismiss={() => setToast('')}
					className="mc-toast"
				/>
			</div>
			{dialog}
		</>
	);
}
