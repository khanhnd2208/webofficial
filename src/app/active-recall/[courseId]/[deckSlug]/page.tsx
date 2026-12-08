import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import ActiveRecallPlayer from '@/components/active-recall/ActiveRecallPlayer';
import RecallClosedPanel from '@/components/active-recall/RecallClosedPanel';
import { routes } from '@/config/routes';
import {
	getPublishedRecallDeckForCourse,
	getRecallClosureForCourse,
} from '@/features/active-recall';

export const dynamic = 'force-dynamic';

const getDeck = cache(getPublishedRecallDeckForCourse);
type PageProps = { params: Promise<{ courseId: string; deckSlug: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { courseId, deckSlug } = await params;
	const deck = await getDeck(courseId, deckSlug);
	return {
		title: deck ? `${deck.studyDeck.title} | Ôn tập` : 'Ôn tập',
		description: deck?.description || undefined,
		robots: { index: false, follow: false },
	};
}

export default async function PublicCourseRecallDeckPage({ params }: PageProps) {
	const { courseId, deckSlug } = await params;
	const deck = await getDeck(courseId, deckSlug);
	if (!deck) {
		const closure = await getRecallClosureForCourse(courseId);
		if (closure.closed) return <RecallClosedPanel closure={closure} />;
		notFound();
	}

	return (
		<ActiveRecallPlayer
			deck={deck.studyDeck}
			backHref={routes.publicCourseRecall(courseId)}
			backLabel="Các bộ thẻ của môn"
			showViToggle
			testHref={routes.publicCourseRecallTest(courseId, deckSlug)}
		/>
	);
}
