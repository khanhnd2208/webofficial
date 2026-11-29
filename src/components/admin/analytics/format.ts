const DAY_MS = 86_400_000;
const VIETNAM_OFFSET_MS = 7 * 3_600_000;

export const WEEKDAY_LABELS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'] as const;

export const TIME_SLOT_LABELS = [
	'Sáng (6–11h)',
	'Trưa (11–14h)',
	'Chiều (14–18h)',
	'Tối (18–22h)',
	'Khuya (22–6h)',
] as const;

export type AnalyticsRhythm = {
	/** Counts for Monday (0) through Sunday (6) in Vietnam time. */
	weekdays: number[];
	/** Counts for the 5 Vietnam time-of-day slots defined in TIME_SLOT_LABELS. */
	slots: number[];
	total: number;
};

export type DeltaSummary = {
	diff: number;
	percent: number | null;
	direction: 'up' | 'down' | 'flat';
	label: string;
};

export function formatNumber(value: number): string {
	return Math.round(value).toLocaleString('vi-VN');
}

export function formatDecimal(value: number, digits = 1): string {
	return value.toLocaleString('vi-VN', {
		minimumFractionDigits: 0,
		maximumFractionDigits: digits,
	});
}

export function formatPercent(part: number, whole: number): string {
	if (!whole || whole <= 0) return '—';
	return `${Math.round((part / whole) * 100)}%`;
}

export function formatDuration(seconds: number): string {
	const safe = Math.max(0, Math.round(seconds));
	if (safe < 60) return `${safe} giây`;
	const minutes = Math.floor(safe / 60);
	const hours = Math.floor(minutes / 60);
	if (hours > 0) {
		const rem = minutes % 60;
		return rem > 0 ? `${hours} giờ ${rem} phút` : `${hours} giờ`;
	}
	return `${minutes} phút`;
}

export function formatShortDuration(seconds: number): string {
	const safe = Math.max(0, Math.round(seconds));
	if (safe === 0) return '0p';
	if (safe < 60) return `${safe}s`;
	const minutes = Math.floor(safe / 60);
	const hours = Math.floor(minutes / 60);
	if (hours > 0) {
		const rem = minutes % 60;
		return rem > 0 ? `${hours}g${rem}p` : `${hours}g`;
	}
	return `${minutes}p`;
}

export function formatDateTimeVi(value: string | null): string {
	if (!value) return '—';
	return new Date(value).toLocaleString('vi-VN', {
		timeZone: 'Asia/Ho_Chi_Minh',
		dateStyle: 'short',
		timeStyle: 'short',
	});
}

export function formatDayVi(isoDay: string): string {
	return new Date(`${isoDay}T12:00:00+07:00`).toLocaleDateString('vi-VN', {
		timeZone: 'Asia/Ho_Chi_Minh',
	});
}

export function formatShortDayVi(isoDay: string): string {
	const parts = isoDay.split('-');
	if (parts.length !== 3) return isoDay;
	return `${parts[2]}/${parts[1]}`;
}

export function computeDelta(current: number, previous: number): DeltaSummary {
	const diff = current - previous;
	if (previous <= 0) {
		if (current <= 0) return { diff: 0, percent: 0, direction: 'flat', label: '0%' };
		return { diff, percent: null, direction: 'up', label: 'Mới' };
	}
	const percent = Math.round((diff / previous) * 100);
	if (percent === 0) return { diff, percent: 0, direction: 'flat', label: '0%' };
	return {
		diff,
		percent,
		direction: percent > 0 ? 'up' : 'down',
		label: `${percent > 0 ? '+' : ''}${percent}%`,
	};
}

export function vietnamIsoDay(date: Date = new Date()): string {
	return new Date(date.getTime() + VIETNAM_OFFSET_MS).toISOString().slice(0, 10);
}

/** Inclusive [startIso, endIso] range plus matching previous period of equal length. */
export function analyticsPeriodBounds(startIso: string, endIso: string) {
	const startMs = Date.parse(`${startIso}T00:00:00.000Z`);
	const endMs = Date.parse(`${endIso}T00:00:00.000Z`);
	const spanDays = Math.max(1, Math.round((endMs - startMs) / DAY_MS) + 1);
	const prevEndMs = startMs - DAY_MS;
	const prevStartMs = prevEndMs - (spanDays - 1) * DAY_MS;
	const prevStartIso = new Date(prevStartMs).toISOString().slice(0, 10);
	const prevEndIso = new Date(prevEndMs).toISOString().slice(0, 10);
	return {
		spanDays,
		startDay: new Date(startMs),
		endDay: new Date(endMs),
		startUtc: new Date(startMs - VIETNAM_OFFSET_MS),
		endExclusiveUtc: new Date(endMs + DAY_MS - VIETNAM_OFFSET_MS),
		prevStartIso,
		prevEndIso,
		prevStartDay: new Date(prevStartMs),
		prevEndDay: new Date(prevEndMs),
		prevStartUtc: new Date(prevStartMs - VIETNAM_OFFSET_MS),
		prevEndExclusiveUtc: new Date(prevEndMs + DAY_MS - VIETNAM_OFFSET_MS),
	};
}

export function emptyRhythm(): AnalyticsRhythm {
	return {
		weekdays: Array.from({ length: WEEKDAY_LABELS.length }, () => 0),
		slots: Array.from({ length: TIME_SLOT_LABELS.length }, () => 0),
		total: 0,
	};
}

export function bucketVietnamTimestamp(date: Date): { weekdayIndex: number; slotIndex: number } {
	const local = new Date(date.getTime() + VIETNAM_OFFSET_MS);
	// JS getUTCDay(): 0 = Sun, 1 = Mon ... 6 = Sat -> map to 0 = Mon ... 6 = Sun.
	const weekdayIndex = (local.getUTCDay() + 6) % 7;
	const hour = local.getUTCHours();
	let slotIndex = 4; // Khuya (22-6h)
	if (hour >= 6 && hour < 11) slotIndex = 0;
	else if (hour >= 11 && hour < 14) slotIndex = 1;
	else if (hour >= 14 && hour < 18) slotIndex = 2;
	else if (hour >= 18 && hour < 22) slotIndex = 3;
	return { weekdayIndex, slotIndex };
}

export function buildRhythmFromDates(dates: Date[]): AnalyticsRhythm {
	const rhythm = emptyRhythm();
	for (const date of dates) {
		const { weekdayIndex, slotIndex } = bucketVietnamTimestamp(date);
		rhythm.weekdays[weekdayIndex] += 1;
		rhythm.slots[slotIndex] += 1;
		rhythm.total += 1;
	}
	return rhythm;
}

function escapeCsvCell(value: string | number | null | undefined): string {
	if (value === null || value === undefined) return '';
	let text = String(value);
	// Defend against spreadsheet formula execution when opened in Excel.
	if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) {
		text = `'${text}`;
	}
	if (/[",\r\n]/.test(text)) {
		return `"${text.replace(/"/g, '""')}"`;
	}
	return text;
}

export function toCsv(
	headers: readonly string[],
	rows: ReadonlyArray<ReadonlyArray<string | number | null | undefined>>,
): string {
	const lines = [headers.map(escapeCsvCell).join(',')];
	for (const row of rows) {
		lines.push(row.map(escapeCsvCell).join(','));
	}
	return lines.join('\r\n');
}
