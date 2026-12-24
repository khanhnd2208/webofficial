import { redirect } from 'next/navigation';

import {
	resolveTeachingWorkspaceTab,
	teachingTabNeedsGroupBoard,
	teachingTabNeedsPublicPage,
	teachingTabNeedsRoster,
} from '@/components/teaching/admin/teachingWorkspaceTab';
import { TeachingWorkspaceShell } from '@/components/teaching/admin/TeachingWorkspaceShell';
import {
	assertClassAccess,
	ensureTeachingPublicDefaults,
	getAttendanceBoardConfig,
	getGradebook,
	getGroupBoard,
	getGroupNumbersByEnrollment,
	getClassNotes,
	isReadOnlyClass,
	listActiveTeachingClassOptions,
	listClassRecallAssignments,
	listRoster,
	teacherScope,
	withoutPrivateStudentFields,
} from '@/features/teaching';
import { isTeachingGroupBoardEnabled } from '@/features/teaching/groupBoardAvailability';
import { routes } from '@/config/routes';
import { listLecturers } from '@/services/userManagementService';
import { getTeachingViewer, orNotFound } from '@/app/my-space/teaching/viewer';

export const dynamic = 'force-dynamic';

export default async function MySpaceTeachingClassPage({
	params,
	searchParams,
}: {
	params: Promise<{ classId: string }>;
	searchParams?: Promise<{ tab?: string; week?: string; tutorial?: string }>;
}) {
	const viewer = await getTeachingViewer();
	if (!viewer) return null;
	const { classId } = await params;
	await orNotFound(assertClassAccess(viewer, classId));
	const query = await searchParams;
	const requestedTab = query?.tab;
	const week = Number(query?.week || '') || null;
	const tutorialId = query?.tutorial || undefined;
	const groupBoardEnabled = viewer.isAdmin && isTeachingGroupBoardEnabled();
	if (requestedTab === 'groups' && !groupBoardEnabled)
		redirect(routes.mySpaceTeachingClass(classId));
	const openTab = resolveTeachingWorkspaceTab(requestedTab, groupBoardEnabled);
	const tab = openTab === 'setup' && !viewer.isAdmin ? 'attendance' : openTab;
	const [
		gradebook,
		board,
		roster,
		publicPage,
		activeClasses,
		groupNumbersByTutorial,
		notes,
		recallAssignments,
		lecturers,
	] = await Promise.all([
		orNotFound(getGradebook(classId, { consistentSnapshot: tab === 'summary' })),
		getAttendanceBoardConfig(classId),
		teachingTabNeedsRoster(tab) ? listRoster(classId) : Promise.resolve(undefined),
		teachingTabNeedsPublicPage(tab)
			? ensureTeachingPublicDefaults(classId)
			: Promise.resolve(undefined),
		listActiveTeachingClassOptions(teacherScope(viewer)),
		teachingTabNeedsGroupBoard(tab, groupBoardEnabled) && tab !== 'groups'
			? getGroupNumbersByEnrollment(classId)
			: Promise.resolve(undefined),
		tab === 'notes' ? getClassNotes(classId) : Promise.resolve(undefined),
		tab === 'recall' ? listClassRecallAssignments(classId) : Promise.resolve(undefined),
		tab === 'setup' ? listLecturers() : Promise.resolve(undefined),
	]);
	const preloadedGroupTutorialId =
		tab === 'groups' && groupBoardEnabled
			? tutorialId && gradebook.tutorials.some((item) => item.id === tutorialId)
				? tutorialId
				: gradebook.tutorials.length === 1
					? gradebook.tutorials[0]!.id
					: undefined
			: undefined;
	const initialGroupBoard = preloadedGroupTutorialId
		? await getGroupBoard(classId, preloadedGroupTutorialId)
		: undefined;
	return (
		<TeachingWorkspaceShell
			gradebook={viewer.isAdmin ? gradebook : withoutPrivateStudentFields(gradebook)}
			roster={viewer.isAdmin ? roster : withoutPrivateStudentFields(roster)}
			lecturers={lecturers}
			board={board}
			publicPage={publicPage}
			groupBoard={initialGroupBoard}
			groupNumbersByTutorial={groupNumbersByTutorial}
			groupBoardEnabled={groupBoardEnabled}
			notes={notes}
			recallAssignments={recallAssignments}
			activeClasses={activeClasses}
			tab={tab}
			week={week}
			tutorialId={tutorialId}
			readOnly={isReadOnlyClass(viewer, gradebook.class.status)}
		/>
	);
}
