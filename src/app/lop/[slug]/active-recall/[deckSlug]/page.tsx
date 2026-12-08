import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import ActiveRecallPlayer from '@/components/active-recall/ActiveRecallPlayer';
import { getPublishedRecallDeckForClass, getRecallClosureForClass } from '@/features/active-recall';
import RecallClosedPanel from '@/components/active-recall/RecallClosedPanel';
import { routes } from '@/config/routes';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
	params,
}: {
	params: Promise<{ slug: string; deckSlug: string }>;
}): Promise<Metadata> {
	const { slug, deckSlug } = await params;
	const deck = await getPublishedRecallDeckForClass(slug, deckSlug);
	if (!deck) return {};
	return {
		title: `${deck.title} | Ôn tập`,
		description: deck.description || `Bộ thẻ ôn tập: ${deck.title}`,
		robots: { index: false, follow: false, nocache: true },
	};
}

export default async function PublicClassRecallDeckPage({
	params,
}: {
	params: Promise<{ slug: string; deckSlug: string }>;
}) {
	const { slug, deckSlug } = await params;
	const deck = await getPublishedRecallDeckForClass(slug, deckSlug);
	if (!deck) {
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
		<ActiveRecallPlayer
			deck={deck}
			classSlug={slug}
			backHref={routes.teachingPublicClassTab(slug, 'recall')}
			backLabel="Ôn tập của lớp"
			showViToggle
			testHref={routes.teachingPublicRecallTest(slug, deckSlug)}
		/>
	);
}
