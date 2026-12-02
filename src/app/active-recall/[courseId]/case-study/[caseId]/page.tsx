import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { CaseStudyPlayer } from '@/components/active-recall/case-study/CaseStudyPlayer';
import { routes } from '@/config/routes';
import { getCaseStudyForCourse } from '@/features/active-recall';

export const dynamic = 'force-dynamic';

const getDetail = cache(getCaseStudyForCourse);
type PageProps = { params: Promise<{ courseId: string; caseId: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { courseId, caseId } = await params;
	const detail = await getDetail(courseId, caseId);
	return {
		title: detail ? `Case ${detail.caseStudy.number} · ${detail.caseStudy.title}` : 'Case Study',
		robots: { index: false, follow: false },
	};
}

export default async function CourseCaseStudyPage({ params }: PageProps) {
	const { courseId, caseId } = await params;
	const detail = await getDetail(courseId, caseId);
	if (!detail) notFound();
	return (
		<CaseStudyPlayer
			key={detail.caseStudy.id}
			caseStudy={detail.caseStudy}
			courseTitle={detail.title}
			listHref={routes.publicCourseCaseStudy(courseId)}
			previousHref={
				detail.previousId ? routes.publicCourseCaseStudy(courseId, detail.previousId) : null
			}
			nextHref={detail.nextId ? routes.publicCourseCaseStudy(courseId, detail.nextId) : null}
		/>
	);
}
