import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { CaseStudyIndex } from '@/components/active-recall/case-study/CaseStudyIndex';
import RecallClosedPanel from '@/components/active-recall/RecallClosedPanel';
import { routes } from '@/config/routes';
import { getCaseStudyIndexForCourse, getRecallClosureForCourse } from '@/features/active-recall';

export const dynamic = 'force-dynamic';

const getIndex = cache(getCaseStudyIndexForCourse);
type PageProps = { params: Promise<{ courseId: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const index = await getIndex((await params).courseId);
	return {
		title: index ? `Case Study · ${index.title}` : 'Case Study',
		robots: { index: false, follow: false },
	};
}

export default async function CourseCaseStudyIndexPage({ params }: PageProps) {
	const { courseId } = await params;
	const index = await getIndex(courseId);
	if (!index) {
		const closure = await getRecallClosureForCourse(courseId);
		if (closure.closed) return <RecallClosedPanel closure={closure} />;
		notFound();
	}
	return (
		<CaseStudyIndex
			title={index.title}
			cases={index.cases}
			basePath={routes.publicCourseCaseStudy(courseId)}
			backHref={routes.publicCourseRecall(courseId)}
			backLabel="Review"
		/>
	);
}
