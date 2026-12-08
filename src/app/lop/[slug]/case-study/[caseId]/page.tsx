import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { CaseStudyPlayer } from '@/components/active-recall/case-study/CaseStudyPlayer';
import RecallClosedPanel from '@/components/active-recall/RecallClosedPanel';
import { routes } from '@/config/routes';
import { getCaseStudyForClass, getRecallClosureForClass } from '@/features/active-recall';

export const dynamic = 'force-dynamic';

const getDetail = cache(getCaseStudyForClass);
type PageProps = { params: Promise<{ slug: string; caseId: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { slug, caseId } = await params;
	const detail = await getDetail(slug, caseId);
	return {
		title: detail ? detail.caseStudy.title : 'Case Study',
		robots: { index: false, follow: false, nocache: true },
	};
}

export default async function ClassCaseStudyPage({ params }: PageProps) {
	const { slug, caseId } = await params;
	const detail = await getDetail(slug, caseId);
	if (!detail) {
		const closure = await getRecallClosureForClass(slug);
		if (closure.closed)
			return (
				<RecallClosedPanel
					closure={closure}
					back={{ href: routes.teachingPublicClass(slug), label: 'Về trang lớp' }}
				/>
			);
		notFound();
	}
	return (
		<CaseStudyPlayer
			key={detail.caseStudy.id}
			caseStudy={detail.caseStudy}
			listHref={routes.teachingPublicCaseStudy(slug)}
		/>
	);
}
