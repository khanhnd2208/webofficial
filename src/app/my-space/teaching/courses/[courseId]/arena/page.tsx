import type { Metadata } from 'next';

import { RecallArena } from '@/components/teaching/arena/RecallArena';
import { assertCourseAccess, getRecallArena, teacherScope } from '@/features/teaching';
import { getTeachingViewer, orNotFound } from '@/app/my-space/teaching/viewer';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
	title: 'Kiểm tra bài cũ',
	robots: { index: false, follow: false },
};

/**
 * Projector screen for a whole course: the lecturer ticks the classes in the
 * room, adds make-up students from other classes, ticks the lessons to ask,
 * and the monster calls students one by one.
 */
export default async function MySpaceTeachingCourseArenaPage({
	params,
	searchParams,
}: {
	params: Promise<{ courseId: string }>;
	searchParams?: Promise<{ class?: string | string[] }>;
}) {
	const viewer = await getTeachingViewer();
	if (!viewer) return null;
	const { courseId } = await params;
	const requested = (await searchParams)?.class;
	await orNotFound(assertCourseAccess(viewer, courseId));
	const data = await orNotFound(getRecallArena(courseId, teacherScope(viewer)));
	const initialClassId = typeof requested === 'string' ? requested : null;
	return <RecallArena data={data} initialClassId={initialClassId} />;
}
