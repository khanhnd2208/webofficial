import { analyticsPeriodBounds, vietnamIsoDay } from '@/components/admin/analytics/format';

const DAY_MS = 24 * 60 * 60_000;
const VIETNAM_OFFSET_MS = 7 * 60 * 60_000;

export const LEARN_RANGE_PRESETS = [7, 30, 90, 365] as const;
export type LearnRangePreset = (typeof LEARN_RANGE_PRESETS)[number];

export type LearnAnalyticsRange = {
	startIso: string;
	endIso: string;
	startDay: Date;
	endDay: Date;
	startUtc: Date;
	endExclusiveUtc: Date;
	spanDays: number;
	presetDays: LearnRangePreset | null;
	prevStartIso: string;
	prevEndIso: string;
	prevStartDay: Date;
	prevEndDay: Date;
	prevStartUtc: Date;
	prevEndExclusiveUtc: Date;
};

function isValidIsoDay(value: string | undefined): value is string {
	return Boolean(
		value &&
		/^\d{4}-\d{2}-\d{2}$/.test(value) &&
		Number.isFinite(Date.parse(value)) &&
		new Date(value).toISOString().slice(0, 10) === value,
	);
}

export function studyReportRange(days: number, now = new Date()) {
	const rangeDays = Number.isFinite(days) ? Math.min(365, Math.max(1, Math.floor(days))) : 30;
	const local = new Date(now.getTime() + VIETNAM_OFFSET_MS);
	const today = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
	const startDay = new Date(today.getTime() - (rangeDays - 1) * DAY_MS);
	return { rangeDays, startDay, start: new Date(startDay.getTime() - VIETNAM_OFFSET_MS) };
}

export function rangeFromDays(days: number, now = new Date()): LearnAnalyticsRange {
	const { rangeDays, startDay } = studyReportRange(days, now);
	const startIso = startDay.toISOString().slice(0, 10);
	const endIso = vietnamIsoDay(now);
	const bounds = analyticsPeriodBounds(startIso, endIso);
	const presetDays = (LEARN_RANGE_PRESETS as readonly number[]).includes(rangeDays)
		? (rangeDays as LearnRangePreset)
		: null;
	return { startIso, endIso, presetDays, ...bounds };
}

export function parseLearnAnalyticsRange(
	query: { days?: string; start?: string; end?: string },
	now = new Date(),
): LearnAnalyticsRange {
	if (isValidIsoDay(query.start) && isValidIsoDay(query.end) && query.start <= query.end) {
		const diffDays =
			Math.round(
				(Date.parse(`${query.end}T00:00:00.000Z`) - Date.parse(`${query.start}T00:00:00.000Z`)) /
					DAY_MS,
			) + 1;
		if (diffDays >= 1 && diffDays <= 366) {
			const bounds = analyticsPeriodBounds(query.start, query.end);
			const today = vietnamIsoDay(now);
			const presetDays =
				query.end === today && (LEARN_RANGE_PRESETS as readonly number[]).includes(diffDays)
					? (diffDays as LearnRangePreset)
					: null;
			return { startIso: query.start, endIso: query.end, presetDays, ...bounds };
		}
	}
	const parsedDays = Number(query.days ?? 30);
	const days = (LEARN_RANGE_PRESETS as readonly number[]).includes(parsedDays) ? parsedDays : 30;
	return rangeFromDays(days, now);
}

export function studyReportPage(value: number) {
	return Number.isFinite(value) ? Math.min(100_000, Math.max(1, Math.floor(value))) : 1;
}

export function fillStudyDays<T extends { day: string }>(
	startDay: Date,
	days: number,
	rows: T[],
	empty: Omit<T, 'day'>,
): T[] {
	const byDay = new Map(rows.map((row) => [row.day, row]));
	return Array.from({ length: days }, (_, index) => {
		const day = new Date(startDay.getTime() + index * DAY_MS).toISOString().slice(0, 10);
		return byDay.get(day) ?? ({ ...empty, day } as T);
	});
}
