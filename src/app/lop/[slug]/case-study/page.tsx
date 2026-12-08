import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import { CaseStudyIndex } from '@/components/active-recall/case-study/CaseStudyIndex';
import RecallClosedPanel from '@/components/active-recall/RecallClosedPanel';
import { routes } from '@/config/routes';
import { getCaseStudyIndexForClass, getRecallClosureForClass } from '@/features/active-recall';

export const dynamic = 'force-dynamic';

const getIndex = cache(getCaseStudyIndexForClass);
type PageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const index = await getIndex((await params).slug);
	return {
		title: index ? `Case Study · ${index.title}` : 'Case Study',
		robots: { index: false, follow: false, nocache: true },
	};
}

export default async function ClassCaseStudyIndexPage({ params }: PageProps) {
	const { slug } = await params;
	const index = await getIndex(slug);
	if (!index) {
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
		<CaseStudyIndex
			title={index.title}
			cases={index.cases}
			basePath={routes.teachingPublicCaseStudy(slug)}
			backHref={routes.teachingPublicClassTab(slug, 'recall')}
			backLabel="Class review"
		/>
	);
}
