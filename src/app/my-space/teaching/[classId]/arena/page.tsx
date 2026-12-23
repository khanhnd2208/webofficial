import { redirect } from 'next/navigation';

import { routes } from '@/config/routes';
import { assertClassAccess, getRecallArenaCourseId } from '@/features/teaching';
import { getTeachingViewer, orNotFound } from '@/app/my-space/teaching/viewer';

export const dynamic = 'force-dynamic';

/** The arena moved to the course: keep old class links working, with that class ticked. */
export default async function MySpaceTeachingClassArenaRedirect({
	params,
}: {
	params: Promise<{ classId: string }>;
}) {
	const viewer = await getTeachingViewer();
	if (!viewer) return null;
	const { classId } = await params;
	await orNotFound(assertClassAccess(viewer, classId));
	const courseId = await orNotFound(getRecallArenaCourseId(classId));
	redirect(routes.mySpaceTeachingArena(courseId, classId));
}
