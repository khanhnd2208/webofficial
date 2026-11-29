import { redirect } from 'next/navigation';

import {
	resolveTeachingWorkspaceTab,
	teachingTabNeedsGroupBoard,
	teachingTabNeedsPublicPage,
	teachingTabNeedsRoster,
} from '@/components/teaching/admin/teachingWorkspaceTab';
import { TeachingWorkspaceShell } from '@/components/teaching/admin/TeachingWorkspaceShell';
import {
	ensureTeachingPublicDefaults,
	getAttendanceBoardConfig,
	getGradebook,
	getGroupBoard,
	getGroupNumbersByEnrollment,
	getClassNotes,
	listActiveTeachingClassOptions,
	listClassRecallAssignments,
	listRoster,
} from '@/features/teaching';
import { isTeachingGroupBoardEnabled } from '@/features/teaching/groupBoardAvailability';
import { routes } from '@/config/routes';
import { auth } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export default async function MySpaceTeachingClassPage({
	params,
	searchParams,
}: {
	params: Promise<{ classId: string }>;
	searchParams?: Promise<{ tab?: string; week?: string; tutorial?: string }>;
}) {
	const { classId } = await params;
	const query = await searchParams;
	const requestedTab = query?.tab;
	const week = Number(query?.week || '') || null;
	const tutorialId = query?.tutorial || undefined;
	const groupBoardEnabled = isTeachingGroupBoardEnabled();
	if (requestedTab === 'groups' && !groupBoardEnabled)
		redirect(routes.mySpaceTeachingClass(classId));
	const tab = resolveTeachingWorkspaceTab(requestedTab, groupBoardEnabled);
	if (tab === 'summary' && (await auth())?.user?.role !== 'admin') return null;
	const [
		gradebook,
		board,
		roster,
		publicPage,
		activeClasses,
		groupNumbersByTutorial,
		notes,
		recallAssignments,
	] = await Promise.all([
		getGradebook(classId, { consistentSnapshot: tab === 'summary' }),
		getAttendanceBoardConfig(classId),
		teachingTabNeedsRoster(tab) ? listRoster(classId) : Promise.resolve(undefined),
		teachingTabNeedsPublicPage(tab)
			? ensureTeachingPublicDefaults(classId)
			: Promise.resolve(undefined),
		listActiveTeachingClassOptions(),
		teachingTabNeedsGroupBoard(tab, groupBoardEnabled) && tab !== 'groups'
			? getGroupNumbersByEnrollment(classId)
			: Promise.resolve(undefined),
		tab === 'notes' ? getClassNotes(classId) : Promise.resolve(undefined),
		tab === 'recall' ? listClassRecallAssignments(classId) : Promise.resolve(undefined),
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
			gradebook={gradebook}
			roster={roster}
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
		/>
	);
}
