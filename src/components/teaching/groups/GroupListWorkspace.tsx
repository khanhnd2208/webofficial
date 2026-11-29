'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { teachingApi } from '@/components/teaching/admin/api';
import { AdminApiError } from '@/lib/admin/client';
import { Dialog, Toast } from '@/components/ui/Dialog';
import type {
	TeachingGroupBoard,
	TeachingGroupRecord,
	TeachingTutorialRecord,
} from '@/features/teaching/types';

import { GroupListAddMemberDialog, type GroupMemberPreview } from './GroupListAddMemberDialog';
import { GroupListHeader } from './GroupListHeader';

export type GroupListWorkspaceProps = {
	classId?: string;
	slug?: string;
	tutorials: TeachingTutorialRecord[];
	initial?: TeachingGroupBoard;
	admin?: boolean;
	highlightedEnrollmentId?: string | null;
	initialTutorialId?: string | null;
};

function fullName(familyName: string, givenName: string) {
	return `${familyName} ${givenName}`.trim();
}

function groupTitle(group: TeachingGroupRecord) {
	const count = group.assignments.length;
	return `Nhóm ${group.displayOrder + 1} · ${count}/${group.effectiveMaxSize} sinh viên`;
}

export function GroupListWorkspace({
	classId,
	slug,
	tutorials,
	initial,
	admin = false,
	highlightedEnrollmentId = null,
	initialTutorialId = null,
}: GroupListWorkspaceProps) {
	const [tutorialId, setTutorialId] = useState(
		() =>
			initial?.tutorialClassId ??
			(initialTutorialId && tutorials.some((tutorial) => tutorial.id === initialTutorialId)
				? initialTutorialId
				: tutorials.length === 1
					? (tutorials[0]?.id ?? '')
					: ''),
	);
	const initialSeed = useRef(initial);
	const [board, setBoard] = useState<TeachingGroupBoard | undefined>(initial);
	const [query, setQuery] = useState('');
	const [loading, setLoading] = useState(false);
	const [toast, setToast] = useState<string | null>(null);
	const [configOpen, setConfigOpen] = useState(false);
	const [groupCountDraft, setGroupCountDraft] = useState(
		String(initial?.groupCount || Math.max(1, Math.ceil((initial?.activeStudentCount ?? 0) / 5))),
	);
	const [defaultSizeDraft, setDefaultSizeDraft] = useState(String(initial?.defaultGroupSize ?? 5));
	const [addGroupId, setAddGroupId] = useState<string | null>(null);
	const [pickerQuery, setPickerQuery] = useState('');
	const [bulkPasteOpen, setBulkPasteOpen] = useState(false);
	const [codesDraft, setCodesDraft] = useState('');
	const [preview, setPreview] = useState<GroupMemberPreview | null>(null);
	const [previewLoading, setPreviewLoading] = useState(false);
	const [moveEnrollmentId, setMoveEnrollmentId] = useState<string | null>(null);
	const [capacityGroupId, setCapacityGroupId] = useState<string | null>(null);
	const [capacityDraft, setCapacityDraft] = useState('');

	const apiBase = admin
		? `/api/admin/teaching/classes/${classId}/groups`
		: `/api/teaching/classes/${slug}/groups`;

	const [reload, setReload] = useState(0);
	const [loadError, setLoadError] = useState('');
	const [saving, setSaving] = useState(false);
	const savingRef = useRef(false);
	const previewRequest = useRef(0);

	useEffect(() => {
		if (!tutorialId) return;
		if (reload === 0 && initialSeed.current?.tutorialClassId === tutorialId) {
			setBoard(initialSeed.current);
			return;
		}
		const controller = new AbortController();
		setLoading(true);
		setLoadError('');
		void teachingApi<TeachingGroupBoard>(
			`${apiBase}?tutorialClassId=${encodeURIComponent(tutorialId)}`,
			{ signal: controller.signal },
		)
			.then((next) => {
				if (!controller.signal.aborted) setBoard(next);
			})
			.catch((error: unknown) => {
				if (!controller.signal.aborted)
					setLoadError(error instanceof Error ? error.message : 'Không tải được danh sách nhóm.');
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoading(false);
			});
		return () => controller.abort();
	}, [apiBase, tutorialId, initial, reload]);

	function changeTutorial(id: string) {
		if (savingRef.current) return;
		previewRequest.current += 1;
		initialSeed.current = undefined;
		setBoard(undefined);
		setLoadError('');
		setConfigOpen(false);
		setAddGroupId(null);
		setCapacityGroupId(null);
		setMoveEnrollmentId(null);
		setPreview(null);
		setPreviewLoading(false);
		setTutorialId(id);
	}

	function beginSave() {
		if (savingRef.current || !board || board.tutorialClassId !== tutorialId) return false;
		savingRef.current = true;
		setSaving(true);
		return true;
	}
	function finishSave() {
		savingRef.current = false;
		setSaving(false);
	}
	function showSaveError(error: unknown, fallback: string) {
		const fields =
			error instanceof AdminApiError ? error.fields?.errors || error.fields?._ : undefined;
		setToast(
			[error instanceof Error ? error.message : fallback, fields].filter(Boolean).join('\n') ||
				fallback,
		);
		if (error instanceof AdminApiError && error.code === 'STALE_BOARD')
			setReload((value) => value + 1);
	}

	const filteredGroups = useMemo(() => {
		if (!board) return [];
		const q = query.trim().toLowerCase();
		const matching = !q
			? board.groups
			: board.groups
					.map((group) => ({
						...group,
						assignments: group.assignments.filter((member) =>
							`${member.studentCode} ${member.familyName} ${member.givenName}`
								.toLowerCase()
								.includes(q),
						),
					}))
					.filter((group) => group.assignments.length > 0);
		if (admin || !highlightedEnrollmentId) return matching;
		const myIndex = matching.findIndex((group) =>
			group.assignments.some((member) => member.enrollmentId === highlightedEnrollmentId),
		);
		if (myIndex <= 0) return matching;
		return [matching[myIndex]!, ...matching.slice(0, myIndex), ...matching.slice(myIndex + 1)];
	}, [admin, board, highlightedEnrollmentId, query]);

	const filteredUnassigned = useMemo(() => {
		if (!board) return [];
		const q = query.trim().toLowerCase();
		return board.unassigned.filter(
			(student) =>
				!q ||
				`${student.studentCode} ${student.familyName} ${student.givenName}`
					.toLowerCase()
					.includes(q),
		);
	}, [board, query]);

	const addTargetGroup = useMemo(
		() => board?.groups.find((group) => group.id === addGroupId) ?? null,
		[board, addGroupId],
	);
	const addTargetRemaining = addTargetGroup
		? addTargetGroup.effectiveMaxSize - addTargetGroup.assignments.length
		: 0;

	const pickerSuggestions = useMemo(() => {
		if (!board || !addGroupId) return [];
		const q = pickerQuery.trim().toLowerCase();
		if (!q) return [];
		return board.unassigned
			.filter((student) =>
				`${student.studentCode} ${student.familyName} ${student.givenName}`
					.toLowerCase()
					.includes(q),
			)
			.slice(0, 8);
	}, [board, addGroupId, pickerQuery]);

	async function saveConfig() {
		if (!classId || !tutorialId || !board || !beginSave()) return;
		const groupCount = Number(groupCountDraft);
		const defaultGroupSize = Number(defaultSizeDraft);
		try {
			const next = await teachingApi<TeachingGroupBoard>(apiBase, {
				method: 'PATCH',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					tutorialClassId: tutorialId,
					groupCount,
					defaultGroupSize,
					expectedVersion: board.version,
				}),
			});
			setBoard(next);
			setConfigOpen(false);
			setToast('Đã cập nhật cấu trúc nhóm.');
		} catch (error) {
			showSaveError(error, 'Không lưu được cấu trúc nhóm.');
		} finally {
			finishSave();
		}
	}

	async function runPreview(groupId: string) {
		if (!classId || !tutorialId) return;
		const studentCodes = codesDraft
			.split(/[\s,;\n\r\t]+/)
			.map((code) => code.trim())
			.filter(Boolean);
		if (!studentCodes.length) {
			setPreview(null);
			return;
		}
		const requestId = ++previewRequest.current;
		setPreviewLoading(true);
		try {
			const result = await teachingApi<GroupMemberPreview>(
				`/api/admin/teaching/classes/${classId}/groups/members`,
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						preview: true,
						tutorialClassId: tutorialId,
						groupId,
						studentCodes,
					}),
				},
			);
			if (requestId === previewRequest.current) setPreview(result);
		} catch (error) {
			if (requestId !== previewRequest.current) return;
			setPreview(null);
			setToast(error instanceof Error ? error.message : 'Không kiểm tra được mã sinh viên.');
		} finally {
			if (requestId === previewRequest.current) setPreviewLoading(false);
		}
	}

	async function saveMembers(groupId: string) {
		if (!classId || !tutorialId || !board || !beginSave()) return;
		const studentCodes = codesDraft
			.split(/[\s,;\n\r\t]+/)
			.map((code) => code.trim())
			.filter(Boolean);
		try {
			const result = await teachingApi<{ board: TeachingGroupBoard; skipped: string[] }>(
				`/api/admin/teaching/classes/${classId}/groups/members`,
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						tutorialClassId: tutorialId,
						groupId,
						studentCodes,
						expectedVersion: board.version,
					}),
				},
			);
			setBoard(result.board);
			setAddGroupId(null);
			setCodesDraft('');
			setPreview(null);
			setToast(
				result.skipped.length
					? `Đã thêm sinh viên vào nhóm. Bỏ qua ${result.skipped.length} mã lỗi:\n${result.skipped.join('\n')}`
					: 'Đã thêm sinh viên vào nhóm.',
			);
		} catch (error) {
			showSaveError(error, 'Không thêm được sinh viên.');
		} finally {
			finishSave();
		}
	}

	async function quickAddMember(groupId: string, studentCode: string) {
		if (!classId || !tutorialId || !board || !beginSave()) return;
		try {
			const result = await teachingApi<{ board: TeachingGroupBoard; skipped: string[] }>(
				`/api/admin/teaching/classes/${classId}/groups/members`,
				{
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						tutorialClassId: tutorialId,
						groupId,
						studentCodes: [studentCode],
						expectedVersion: board.version,
					}),
				},
			);
			setBoard(result.board);
			setPickerQuery('');
			setToast('Đã thêm sinh viên vào nhóm.');
		} catch (error) {
			showSaveError(error, 'Không thêm được sinh viên.');
		} finally {
			finishSave();
		}
	}

	async function moveMember(enrollmentId: string, targetGroupId: string | null) {
		if (!classId || !tutorialId || !board || !beginSave()) return;
		try {
			const next = await teachingApi<TeachingGroupBoard>(
				`/api/admin/teaching/classes/${classId}/groups/assignments`,
				{
					method: targetGroupId ? 'PUT' : 'DELETE',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						tutorialClassId: tutorialId,
						enrollmentId,
						...(targetGroupId ? { targetGroupId } : {}),
						expectedVersion: board.version,
					}),
				},
			);
			setBoard(next);
			setMoveEnrollmentId(null);
			setToast(targetGroupId ? 'Đã chuyển nhóm.' : 'Đã bỏ khỏi nhóm.');
		} catch (error) {
			showSaveError(error, 'Không cập nhật được nhóm.');
		} finally {
			finishSave();
		}
	}

	async function saveCapacity(groupId: string) {
		if (!classId || !tutorialId || !board || !beginSave()) return;
		const trimmed = capacityDraft.trim();
		const maxSize = trimmed ? Number(trimmed) : null;
		try {
			const next = await teachingApi<TeachingGroupBoard>(
				`/api/admin/teaching/classes/${classId}/groups/${groupId}/capacity`,
				{
					method: 'PATCH',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({
						tutorialClassId: tutorialId,
						maxSize,
						expectedVersion: board.version,
					}),
				},
			);
			setBoard(next);
			setCapacityGroupId(null);
			setToast('Đã cập nhật sức chứa nhóm.');
		} catch (error) {
			showSaveError(error, 'Không cập nhật được sức chứa.');
		} finally {
			finishSave();
		}
	}

	if (!tutorials.length) {
		return (
			<div className="group-list-empty mc-surface p-6 text-sm text-ink-secondary">
				Lớp chưa có tutorial. Hãy tạo tutorial trước khi xếp nhóm.
			</div>
		);
	}

	return (
		<div className="group-list-workspace" aria-busy={loading || saving}>
			<GroupListHeader
				admin={admin}
				board={board}
				tutorials={tutorials}
				tutorialId={tutorialId}
				saving={saving}
				loading={loading}
				onChangeTutorial={changeTutorial}
				onOpenConfig={() => {
					if (!board) return;
					setGroupCountDraft(
						String(board.groupCount || Math.max(1, Math.ceil(board.activeStudentCount / 5))),
					);
					setDefaultSizeDraft(String(board.defaultGroupSize));
					setConfigOpen(true);
				}}
			/>

			<div className="group-list-toolbar mt-4 flex flex-wrap items-center gap-3">
				<input
					type="search"
					className="mc-input min-h-11 min-w-[14rem] flex-1"
					placeholder="Tìm theo mã hoặc tên sinh viên…"
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					aria-label="Tìm sinh viên"
				/>
				{loading ? <span className="text-xs text-ink-secondary">Đang tải…</span> : null}
			</div>

			{loadError ? (
				<div role="alert" className="mt-4 text-danger">
					{loadError}{' '}
					<button type="button" onClick={() => setReload((value) => value + 1)}>
						Thử lại
					</button>
				</div>
			) : null}

			{loading ? (
				<div className="group-list-grid mt-4" aria-label="Đang tải danh sách nhóm">
					{[0, 1, 2].map((index) => (
						<div key={index} className="group-list-section mc-surface space-y-3 p-4 animate-pulse">
							<div className="h-5 w-24 rounded bg-surface-sunken" />
							<div className="h-4 w-full rounded bg-surface-sunken" />
							<div className="h-4 w-5/6 rounded bg-surface-sunken" />
							<div className="h-4 w-4/6 rounded bg-surface-sunken" />
						</div>
					))}
				</div>
			) : loadError ? null : !tutorialId ? (
				<p className="mt-6 text-sm text-ink-secondary">Chọn tutorial để xem danh sách nhóm.</p>
			) : !board?.configured || board.tutorialClassId !== tutorialId ? (
				<div className="group-list-empty mc-surface mt-4 p-6 text-sm text-ink-secondary">
					{admin
						? 'Chưa thiết lập nhóm cho tutorial này. Bấm “Thiết lập nhóm” để bắt đầu.'
						: 'Giảng viên chưa thiết lập nhóm cho tutorial này.'}
				</div>
			) : (
				<div className="group-list-grid mt-4">
					{filteredGroups.map((group) => {
						const sourceGroup = board.groups.find((item) => item.id === group.id) ?? group;
						const ratio = sourceGroup.effectiveMaxSize
							? sourceGroup.assignments.length / sourceGroup.effectiveMaxSize
							: 0;
						const isMyGroup =
							!admin &&
							Boolean(highlightedEnrollmentId) &&
							sourceGroup.assignments.some(
								(member) => member.enrollmentId === highlightedEnrollmentId,
							);
						return (
							<section
								key={group.id}
								className="group-list-section mc-surface overflow-hidden"
								data-density={ratio >= 1 ? 'full' : 'open'}
								data-my-group={isMyGroup ? 'true' : undefined}
							>
								<div className="group-list-section-head">
									<div className="group-list-section-title">
										<h3>Nhóm {sourceGroup.displayOrder + 1}</h3>
										{isMyGroup ? (
											<span className="rounded-full bg-accent-subtle px-2 py-0.5 text-xs font-semibold text-accent">
												Nhóm của bạn
											</span>
										) : null}
									</div>
									<span
										className="group-list-capacity"
										aria-label={`${sourceGroup.assignments.length} trên ${sourceGroup.effectiveMaxSize} sinh viên`}
									>
										{sourceGroup.assignments.length}/{sourceGroup.effectiveMaxSize}
									</span>
									{admin ? (
										<div className="flex flex-wrap gap-1.5">
											<button
												type="button"
												disabled={saving}
												className="mc-button mc-button-secondary min-h-8 px-2.5 text-xs"
												onClick={() => {
													setCapacityGroupId(group.id);
													setCapacityDraft(group.maxSize != null ? String(group.maxSize) : '');
												}}
											>
												Sức chứa
											</button>
											<button
												type="button"
												disabled={saving}
												className="mc-button mc-button-primary min-h-8 px-2.5 text-xs"
												onClick={() => {
													setAddGroupId(group.id);
													setPickerQuery('');
													setBulkPasteOpen(false);
													setCodesDraft('');
													setPreview(null);
												}}
											>
												Thêm sinh viên
											</button>
										</div>
									) : null}
								</div>

								{group.assignments.length ? (
									<div className="group-list-table-wrap overflow-x-auto">
										<table
											className="group-list-table"
											aria-label={`Danh sách nhóm ${sourceGroup.displayOrder + 1}`}
										>
											<thead>
												<tr>
													<th scope="col">MSV</th>
													<th scope="col">Tên sinh viên</th>
												</tr>
											</thead>
											<tbody>
												{group.assignments.map((member) => {
													const isMe = !admin && member.enrollmentId === highlightedEnrollmentId;
													return (
														<tr key={member.enrollmentId} data-me={isMe ? 'true' : undefined}>
															<td className="group-list-student-code">{member.studentCode}</td>
															<td>
																<div className="group-list-student-cell">
																	<span className="group-list-student-name inline-flex items-center gap-2">
																		<span>{fullName(member.familyName, member.givenName)}</span>
																		{isMe ? (
																			<span className="rounded-full bg-accent-subtle px-2 py-0.5 text-xs font-semibold text-accent">
																				Bạn
																			</span>
																		) : null}
																	</span>
																	{admin ? (
																		<div className="group-list-actions">
																			<button
																				type="button"
																				className="mc-button mc-button-ghost text-xs"
																				onClick={() => setMoveEnrollmentId(member.enrollmentId)}
																			>
																				Chuyển nhóm
																			</button>
																			<button
																				type="button"
																				className="mc-button mc-button-ghost text-xs text-danger"
																				onClick={() => void moveMember(member.enrollmentId, null)}
																			>
																				Bỏ khỏi nhóm
																			</button>
																		</div>
																	) : null}
																</div>
															</td>
														</tr>
													);
												})}
											</tbody>
										</table>
									</div>
								) : (
									<p className="px-4 py-6 text-sm text-ink-secondary">
										Chưa có sinh viên trong nhóm.
									</p>
								)}
							</section>
						);
					})}

					{board.unassigned.length > 0 ? (
						<section className="group-list-section group-list-unassigned mc-surface overflow-hidden">
							<div className="group-list-section-head">
								<h3>Chưa xếp nhóm</h3>
								<span className="group-list-capacity">{filteredUnassigned.length} sinh viên</span>
							</div>
							{filteredUnassigned.length ? (
								<table className="group-list-table" aria-label="Sinh viên chưa xếp nhóm">
									<thead>
										<tr>
											<th scope="col">MSV</th>
											<th scope="col">Tên sinh viên</th>
										</tr>
									</thead>
									<tbody>
										{filteredUnassigned.map((student) => (
											<tr key={student.enrollmentId}>
												<td className="group-list-student-code">{student.studentCode}</td>
												<td>
													<div className="group-list-student-cell">
														<span className="group-list-student-name">
															{fullName(student.familyName, student.givenName)}
														</span>
														{admin && board.groups.length > 0 ? (
															<div className="group-list-actions">
																<button
																	type="button"
																	disabled={saving}
																	className="mc-button mc-button-secondary text-xs"
																	onClick={() => setMoveEnrollmentId(student.enrollmentId)}
																>
																	Xếp vào nhóm
																</button>
															</div>
														) : null}
													</div>
												</td>
											</tr>
										))}
									</tbody>
								</table>
							) : (
								<p className="px-4 py-5 text-sm text-ink-secondary">
									Không có sinh viên phù hợp với tìm kiếm.
								</p>
							)}
						</section>
					) : null}
					{query.trim() && !filteredGroups.length && !board.unassigned.length ? (
						<p className="group-list-unassigned py-5 text-sm text-ink-secondary">
							Không có sinh viên phù hợp với tìm kiếm.
						</p>
					) : null}
				</div>
			)}

			{admin && configOpen && board ? (
				<Dialog
					open
					title="Thiết lập nhóm"
					onClose={() => {
						if (!savingRef.current) setConfigOpen(false);
					}}
				>
					<div className="space-y-4">
						<label className="block text-sm">
							<span className="mb-1 block font-medium">Số nhóm</span>
							<input
								type="number"
								min={1}
								max={50}
								className="mc-input w-full"
								value={groupCountDraft}
								onChange={(event) => setGroupCountDraft(event.target.value)}
							/>
						</label>
						<label className="block text-sm">
							<span className="mb-1 block font-medium">Sức chứa mặc định mỗi nhóm</span>
							<input
								type="number"
								min={1}
								max={50}
								className="mc-input w-full"
								value={defaultSizeDraft}
								onChange={(event) => setDefaultSizeDraft(event.target.value)}
							/>
						</label>
						<p className="text-xs text-ink-secondary">
							Giảm số nhóm chỉ khi các nhóm cuối đã trống. Sức chứa mặc định không ghi đè nhóm đã
							chỉnh riêng.
						</p>
						<div className="flex justify-end gap-2">
							<button
								type="button"
								className="mc-button mc-button-secondary"
								onClick={() => setConfigOpen(false)}
							>
								Hủy
							</button>
							<button
								type="button"
								disabled={saving}
								className="mc-button mc-button-primary"
								onClick={() => void saveConfig()}
							>
								Lưu
							</button>
						</div>
					</div>
				</Dialog>
			) : null}

			<GroupListAddMemberDialog
				open={Boolean(admin && addGroupId)}
				saving={saving}
				remaining={addTargetRemaining}
				pickerQuery={pickerQuery}
				pickerSuggestions={pickerSuggestions}
				bulkPasteOpen={bulkPasteOpen}
				codesDraft={codesDraft}
				preview={preview}
				previewLoading={previewLoading}
				onPickerQueryChange={setPickerQuery}
				onQuickAdd={(studentCode) => {
					if (addGroupId) void quickAddMember(addGroupId, studentCode);
				}}
				onToggleBulkPaste={() => setBulkPasteOpen((value) => !value)}
				onCodesDraftChange={(value) => {
					previewRequest.current += 1;
					setPreviewLoading(false);
					setCodesDraft(value);
					setPreview(null);
				}}
				onRunPreview={() => {
					if (addGroupId) void runPreview(addGroupId);
				}}
				onSaveBulk={() => {
					if (addGroupId) void saveMembers(addGroupId);
				}}
				onClose={() => {
					if (savingRef.current) return;
					previewRequest.current += 1;
					setAddGroupId(null);
					setPickerQuery('');
					setBulkPasteOpen(false);
					setPreview(null);
					setCodesDraft('');
				}}
			/>

			{admin && moveEnrollmentId && board ? (
				<Dialog
					open
					title="Chọn nhóm đích"
					onClose={() => {
						if (!savingRef.current) setMoveEnrollmentId(null);
					}}
				>
					<div className="space-y-2">
						{board.groups.map((group) => {
							const full = group.assignments.length >= group.effectiveMaxSize;
							return (
								<button
									key={group.id}
									type="button"
									disabled={saving || full}
									className="mc-button mc-button-secondary flex w-full items-center justify-between"
									onClick={() => void moveMember(moveEnrollmentId, group.id)}
								>
									<span>{groupTitle(group)}</span>
									{full ? <span className="text-xs text-ink-tertiary">Đã đầy</span> : null}
								</button>
							);
						})}
						<div className="flex justify-end pt-2">
							<button
								type="button"
								className="mc-button mc-button-secondary"
								onClick={() => setMoveEnrollmentId(null)}
							>
								Đóng
							</button>
						</div>
					</div>
				</Dialog>
			) : null}

			{admin && capacityGroupId && board ? (
				<Dialog
					open
					title="Sức chứa nhóm"
					onClose={() => {
						if (!savingRef.current) setCapacityGroupId(null);
					}}
				>
					<div className="space-y-4">
						<label className="block text-sm">
							<span className="mb-1 block font-medium">
								Sức chứa riêng (để trống = dùng mặc định {board.defaultGroupSize})
							</span>
							<input
								type="number"
								min={1}
								max={50}
								className="mc-input w-full"
								value={capacityDraft}
								onChange={(event) => setCapacityDraft(event.target.value)}
							/>
						</label>
						<div className="flex justify-end gap-2">
							<button
								type="button"
								className="mc-button mc-button-secondary"
								onClick={() => setCapacityGroupId(null)}
							>
								Hủy
							</button>
							<button
								type="button"
								disabled={saving}
								className="mc-button mc-button-primary"
								onClick={() => void saveCapacity(capacityGroupId)}
							>
								Lưu
							</button>
						</div>
					</div>
				</Dialog>
			) : null}

			{toast ? <Toast message={toast} visible onDismiss={() => setToast(null)} /> : null}
		</div>
	);
}
