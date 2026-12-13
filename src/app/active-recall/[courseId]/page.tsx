import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import RecallCourseIndex from '@/components/active-recall/RecallCourseIndex';
import RecallClosedPanel from '@/components/active-recall/RecallClosedPanel';
import { routes } from '@/config/routes';
import {
	countOpenCaseStudies,
	getPublishedRecallCourse,
	getRecallClosureForCourse,
	listRecallLettersForCourse,
} from '@/features/active-recall';

export const dynamic = 'force-dynamic';

const getCourse = cache(getPublishedRecallCourse);
type PageProps = { params: Promise<{ courseId: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const course = await getCourse((await params).courseId);
	return {
		title: course ? `Ôn tập · ${course.courseName}` : 'Ôn tập',
		robots: { index: false, follow: false },
	};
}

export default async function PublicCourseRecallPage({ params }: PageProps) {
	const { courseId } = await params;
	const [course, caseCount, letters] = await Promise.all([
		getCourse(courseId),
		countOpenCaseStudies(courseId),
		listRecallLettersForCourse(courseId),
	]);
	if (!course) {
		const closure = await getRecallClosureForCourse(courseId);
		if (closure.closed) return <RecallClosedPanel closure={closure} letters={letters} />;
		notFound();
	}

	return (
		<RecallCourseIndex
			title={course.courseName}
			letters={letters}
			testHref={routes.publicCourseRecallTest(courseId)}
			caseStudy={caseCount > 0 ? { href: routes.publicCourseCaseStudy(courseId) } : undefined}
			groups={[
				{
					id: 'lessons',
					title: 'Học theo bài',
					decks: course.decks.map(({ slug, ...deck }) => ({
						...deck,
						href: routes.publicCourseRecallDeck(courseId, slug),
					})),
				},
			]}
		/>
	);
}
