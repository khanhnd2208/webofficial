import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { CaseStudyPlayer } from '@/components/active-recall/case-study/CaseStudyPlayer';
import { routes } from '@/config/routes';
import { getCaseStudyForClass } from '@/features/active-recall';

export const dynamic = 'force-dynamic';

const getDetail = cache(getCaseStudyForClass);
type PageProps = { params: Promise<{ slug: string; caseId: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { slug, caseId } = await params;
	const detail = await getDetail(slug, caseId);
	return {
		title: detail ? `Case ${detail.caseStudy.number} · ${detail.caseStudy.title}` : 'Case Study',
		robots: { index: false, follow: false, nocache: true },
	};
}

export default async function ClassCaseStudyPage({ params }: PageProps) {
	const { slug, caseId } = await params;
	const detail = await getDetail(slug, caseId);
	if (!detail) notFound();
	return (
		<CaseStudyPlayer
			key={detail.caseStudy.id}
			caseStudy={detail.caseStudy}
			courseTitle={detail.title}
			listHref={routes.teachingPublicCaseStudy(slug)}
			previousHref={
				detail.previousId ? routes.teachingPublicCaseStudy(slug, detail.previousId) : null
			}
			nextHref={detail.nextId ? routes.teachingPublicCaseStudy(slug, detail.nextId) : null}
		/>
	);
}
