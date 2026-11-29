import { redirect } from 'next/navigation';

import { routes } from '@/config/routes';

export const dynamic = 'force-dynamic';

/** Preserves Teaching bookmarks and deep links by forwarding to the unified Admin Studio report. */
export default async function LegacyTeachingRecallAnalyticsPage({
	searchParams,
}: {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
	const params = await searchParams;
	const query = new URLSearchParams();
	for (const [key, value] of Object.entries(params)) {
		const first = Array.isArray(value) ? value[0] : value;
		if (first) query.set(key, first);
	}
	const qs = query.toString();
	redirect(qs ? `${routes.admin.recallAnalytics}?${qs}` : routes.admin.recallAnalytics);
}
