import { notFound, redirect } from 'next/navigation';

import { getAdminRecallDeck } from '@/features/active-recall';
import { routes } from '@/config/routes';

import { requireAdmin } from '../../../requireAdmin';

export const dynamic = 'force-dynamic';

export default async function LegacyEditActiveRecallRedirect({
	params,
}: {
	params: Promise<{ id: string }>;
}) {
	const denied = await requireAdmin();
	if (denied) return denied;

	const { id } = await params;
	const deck = await getAdminRecallDeck(id);
	if (!deck) notFound();
	redirect(routes.mySpaceTeachingRecallEdit(deck.courseId, deck.id));
}
