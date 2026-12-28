import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';

import { isEndedLearnCourse } from '@/config/endedCourses';
import { getLearnCourseOutline } from '@/features/learn/service';
import { auth } from '@/lib/auth';
import { incomingLearnPath } from '@/lib/auth/incomingPath';

import { learnViewerFrom } from '../viewer';

/**
 * Answers 404 for a course that is missing or not published. It has to happen here: `loading.tsx`
 * starts the response with status 200 before the page below can tell. For the same reason there is
 * no `loading.tsx` in the parent folder. The lookup is cached, so the page does not repeat it.
 */
export default async function LearnCourseLayout({
	children,
	params,
}: {
	children: ReactNode;
	params: Promise<{ slug: string }>;
}) {
	const [{ slug }, session] = await Promise.all([params, auth()]);
	if (isEndedLearnCourse(slug)) return children;
	// A guest on a section link signs in first, whatever the course: a draft opens for its admin.
	const opened = new URL(await incomingLearnPath(), 'http://site.invalid');
	if (!session?.user && opened.searchParams.get('s')) return children;

	if (!(await getLearnCourseOutline(slug, learnViewerFrom(session)))) notFound();
	return children;
}
