import { TeachingStatus } from '../ui/TeachingElements';
import Link from 'next/link';
import { Suspense } from 'react';

import { routes } from '@/config/routes';
import type {
	TeachingAttendanceBoardConfig,
	TeachingGradebook,
	TeachingGroupBoard,
	GroupNumbersByTutorial,
	TeachingPublicPageConfig,
	TeachingRosterStudent,
	TeachingClassNoteRecord,
	TeachingClassRecallAssignment,
} from '@/features/teaching/types';

import { TeachingReadOnlyProvider } from '../TeachingAccess';
import { ClassNotesWorkspace } from '../public/ClassNotesWorkspace';
import { StudentPageWorkspace } from './StudentPageWorkspace';
import { GroupBoardWorkspaceLoader } from '@/components/teaching/groups/GroupBoardWorkspaceLoader';
import { GradebookWorkspace } from './GradebookWorkspace';
import { GradeSummaryWorkspace } from './GradeSummaryWorkspace';
import { RosterWorkspace } from './RosterWorkspace';
import { SessionsWorkspace } from './SessionsWorkspace';
import { SettingsForm, type ClassLecturerOption } from './SettingsForm';
import { TeachingArenaLauncher } from './TeachingArenaLauncher';
import { TeachingAppHeader } from './TeachingAppHeader';
import { TeachingClassSwitcher, type TeachingClassSwitchOption } from './TeachingClassSwitcher';
import { TeachingManagementMenu } from './TeachingManagementMenu';
import {
	TeachingCoreTabs,
	TeachingPendingBody,
	TeachingWorkspacePending,
} from './TeachingWorkspacePending';
import { resolveTeachingWorkspaceTab } from './teachingWorkspaceTab';
import { ClassNotesAdminWorkspace } from './ClassNotesAdminWorkspace';
import { ClassRecallWorkspace } from './ClassRecallWorkspace';

export function TeachingWorkspaceShell({
	gradebook,
	roster,
	board,
	publicPage,
	groupBoard,
	groupNumbersByTutorial,
	groupBoardEnabled,
	tab,
	notes,
	recallAssignments,
	lecturers,
	activeClasses = [],
	week,
	tutorialId,
	readOnly = false,
}: {
	gradebook: TeachingGradebook;
	roster?: { class: TeachingGradebook['class']; students: TeachingRosterStudent[] };
	board: TeachingAttendanceBoardConfig;
	publicPage?: TeachingPublicPageConfig;
	groupBoard?: TeachingGroupBoard;
	groupNumbersByTutorial?: GroupNumbersByTutorial;
	groupBoardEnabled: boolean;
	tab?: string;
	notes?: TeachingClassNoteRecord[];
	recallAssignments?: TeachingClassRecallAssignment[];
	lecturers?: ClassLecturerOption[];
	activeClasses?: TeachingClassSwitchOption[];
	week?: number | null;
	tutorialId?: string;
	/** A lecturer in an archived class: everything can be opened, nothing can be changed. */
	readOnly?: boolean;
}) {
	const activeTab = resolveTeachingWorkspaceTab(tab, groupBoardEnabled);
	const isGradebookTab = activeTab === 'attendance' || activeTab === 'cp';

	return (
		<TeachingWorkspacePending initialWeek={week}>
			<div
				className={`teaching-workspace-shell py-2 sm:py-3 ${isGradebookTab ? 'teaching-workspace-shell-gradebook' : ''}`}
				data-teaching-shell
			>
				<TeachingAppHeader
					backHref={routes.mySpaceTeaching}
					backLabel="Các lớp"
					eyebrow={
						<>
							<Link
								href={routes.mySpaceTeachingCourse(gradebook.class.courseId)}
								className="underline-offset-2 hover:underline"
								title="Mở trang môn học"
							>
								{gradebook.class.courseCode}
							</Link>
							{` · Mã lớp ${gradebook.class.classCode ?? gradebook.class.groupNo} · ${gradebook.class.term}`}
						</>
					}
					eyebrowTitle={`${gradebook.class.courseCode} · Mã lớp ${gradebook.class.classCode ?? gradebook.class.groupNo} · ${gradebook.class.term}`}
					title={gradebook.class.courseName}
					description={
						<div className="teaching-class-meta flex flex-nowrap items-center gap-1.5 overflow-x-auto">
							<span className="mc-meta">{gradebook.stats.studentCount} sinh viên</span>
							<TeachingStatus tone={gradebook.class.status === 'ACTIVE' ? 'ok' : 'muted'}>
								{gradebook.class.status === 'ACTIVE' ? 'Đang hoạt động' : 'Đã lưu trữ'}
							</TeachingStatus>
							<TeachingStatus tone={board.attendanceVisible ? 'info' : 'muted'}>
								{board.attendanceVisible ? 'Đang chia sẻ' : 'Chưa chia sẻ'}
							</TeachingStatus>
						</div>
					}
					actions={
						<div className="flex items-center gap-2">
							<TeachingClassSwitcher
								currentClassId={gradebook.class.id}
								activeTab={activeTab}
								classes={activeClasses}
							/>
							{readOnly ? null : (
								<TeachingArenaLauncher
									courseId={gradebook.class.courseId}
									classId={gradebook.class.id}
								/>
							)}
							<TeachingManagementMenu
								classId={gradebook.class.id}
								activeTab={activeTab}
								publicPath={board.publicPath}
							/>
						</div>
					}
					tabs={
						<Suspense>
							<TeachingCoreTabs
								classId={gradebook.class.id}
								activeTab={activeTab}
								groupBoardEnabled={groupBoardEnabled}
								tutorialId={tutorialId}
							/>
						</Suspense>
					}
				/>

				<TeachingPendingBody
					className={`mt-4 ${isGradebookTab ? 'teaching-workspace-content' : ''}`}
				>
					<TeachingReadOnlyProvider readOnly={readOnly}>
						{readOnly ? (
							<p className="mc-banner mb-3" role="note">
								Lớp đã lưu trữ, bạn chỉ xem được. Cần sửa thì nhờ admin khôi phục lớp.
							</p>
						) : null}
						{isGradebookTab ? (
							<GradebookWorkspace
								initial={gradebook}
								initialView={activeTab === 'cp' ? 'participation' : 'attendance'}
								groupNumbersByTutorial={groupBoardEnabled ? groupNumbersByTutorial : undefined}
								initialWeek={week ?? null}
								initialTutorialId={tutorialId}
							/>
						) : null}
						{activeTab === 'summary' ? <GradeSummaryWorkspace gradebook={gradebook} /> : null}
						{groupBoardEnabled && activeTab === 'groups' ? (
							<GroupBoardWorkspaceLoader
								classId={gradebook.class.id}
								slug={gradebook.class.publicSlug ?? undefined}
								tutorials={gradebook.tutorials}
								initial={groupBoard}
								admin
							/>
						) : null}
						{activeTab === 'notes' ? (
							readOnly ? (
								<ClassNotesWorkspace
									notes={(notes ?? []).map((note) => ({
										id: note.id,
										title: note.draftTitle || 'Chưa đặt tiêu đề',
										html: note.draftHtml,
									}))}
									emptyText="Lớp này không có ghi chú."
								/>
							) : (
								<ClassNotesAdminWorkspace classId={gradebook.class.id} initial={notes ?? []} />
							)
						) : null}
						{activeTab === 'recall' ? (
							<ClassRecallWorkspace
								classId={gradebook.class.id}
								courseId={gradebook.class.courseId}
								initial={recallAssignments ?? []}
							/>
						) : null}
						{activeTab === 'students' ? (
							<RosterWorkspace
								classId={gradebook.class.id}
								tutorials={gradebook.tutorials}
								students={roster?.students ?? []}
							/>
						) : null}
						{activeTab === 'setup' ? (
							<div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_23rem]">
								<SettingsForm teachingClass={gradebook.class} lecturers={lecturers} />
								<div className="min-w-0 xl:sticky xl:top-6">
									<SessionsWorkspace classId={gradebook.class.id} tutorials={gradebook.tutorials} />
								</div>
							</div>
						) : null}
						{activeTab === 'share' ? (
							<StudentPageWorkspace page={publicPage} board={board} />
						) : null}
					</TeachingReadOnlyProvider>
				</TeachingPendingBody>
			</div>
		</TeachingWorkspacePending>
	);
}
