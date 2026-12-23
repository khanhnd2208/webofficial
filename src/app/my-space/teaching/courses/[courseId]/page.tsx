import { TeachingCourseWorkspace } from '@/components/teaching/admin/TeachingCourseWorkspace';
import { getAdminRecallClosure, listAdminRecallDecksForCourse } from '@/features/active-recall';
import { getTeachingCourseWorkspace, teacherScope } from '@/features/teaching';
import { getTeachingViewer, orNotFound } from '@/app/my-space/teaching/viewer';
import { getLecturerNames } from '@/services/userManagementService';

export const dynamic = 'force-dynamic';

export default async function TeachingCoursePage({
	params,
	searchParams,
}: {
	params: Promise<{ courseId: string }>;
	searchParams?: Promise<{ tab?: string }>;
}) {
	const viewer = await getTeachingViewer();
	if (!viewer) return null;
	const { courseId } = await params;
	const wantsRecall = (await searchParams)?.tab === 'recall';
	// Cards belong to the admin; a lecturer turns decks on and off inside each class.
	const tab = wantsRecall && viewer.isAdmin ? 'recall' : 'classes';
	const course = await orNotFound(getTeachingCourseWorkspace(courseId, teacherScope(viewer)));
	const [decks, closure, teacherNames] = await Promise.all([
		viewer.isAdmin ? listAdminRecallDecksForCourse(courseId) : [],
		getAdminRecallClosure(courseId),
		viewer.isAdmin ? getLecturerNames() : undefined,
	]);
	return (
		<TeachingCourseWorkspace
			course={course}
			decks={decks}
			tab={tab}
			closure={closure}
			teacherNames={teacherNames}
		/>
	);
}
