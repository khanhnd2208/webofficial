import { routes } from '@/config/routes';
import type { RecallReportFilters } from '@/features/active-recall/analytics/contracts';

export const RECALL_RANGE_PRESETS = [7, 30, 90, 365] as const;

export function recallReportHref(
	filters: RecallReportFilters,
	overrides: Partial<RecallReportFilters> & { tab?: string } = {},
): string {
	const { tab, ...filterOverrides } = overrides;
	const values = { ...filters, ...filterOverrides };
	const entries = Object.entries(values)
		.filter(([, value]) => value !== '')
		.map(([key, value]) => [key, String(value)]);
	if (tab && tab !== 'overview') entries.push(['tab', tab]);
	const query = new URLSearchParams(entries);
	return `${routes.admin.recallAnalytics}?${query.toString()}`;
}

export function recallExportHref(filters: RecallReportFilters, view: string): string {
	const entries = Object.entries(filters)
		.filter(
			([key, value]) =>
				value !== '' && key !== 'page' && key !== 'historyPage' && key !== 'visitor',
		)
		.map(([key, value]) => [key, String(value)]);
	entries.push(['view', view]);
	const query = new URLSearchParams(entries);
	return `/api/admin/active-recall/analytics/export?${query.toString()}`;
}

export function activeRecallPreset(
	start: string,
	end: string,
	today: string,
): (typeof RECALL_RANGE_PRESETS)[number] | null {
	if (end !== today) return null;
	const diffDays =
		Math.round(
			(Date.parse(`${end}T00:00:00.000Z`) - Date.parse(`${start}T00:00:00.000Z`)) / 86_400_000,
		) + 1;
	return (RECALL_RANGE_PRESETS as readonly number[]).includes(diffDays)
		? (diffDays as (typeof RECALL_RANGE_PRESETS)[number])
		: null;
}

export function visitorLabel(publicId: string): string {
	return `Khách ${publicId.slice(0, 8)}`;
}
