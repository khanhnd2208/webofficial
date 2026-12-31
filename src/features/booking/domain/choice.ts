/** The half-hours a guest has tapped, and how that choice survives a trip to Google. */

import { routes } from '@/config/routes';

import { isDaySpan, type Span } from './rules';
import { atTime, clock, dayKey, SLOT_MS } from './time';

const MAX_SLOTS = 48;

/**
 * Tapping a half-hour next to the choice extends it; tapping one inside drops it and what follows
 * (or what comes before, for the first); tapping anywhere else starts again.
 */
export function toggleSlot(choice: Span | null, slot: number): Span | null {
	const only = { start: slot, end: slot + SLOT_MS };
	if (!choice || dayKey(choice.start) !== dayKey(slot)) return only;
	if (slot === choice.end) return { start: choice.start, end: only.end };
	if (only.end === choice.start) return { start: slot, end: choice.end };
	if (slot < choice.start || slot > choice.end) return only;
	if (slot === choice.start) {
		return only.end === choice.end ? null : { start: only.end, end: choice.end };
	}
	return { start: choice.start, end: slot };
}

export function slotsOf({ start, end }: Span): number[] {
	return Array.from({ length: (end - start) / SLOT_MS }, (_, index) => start + index * SLOT_MS);
}

export function isFree(choice: Span, free: ReadonlySet<number>): boolean {
	return slotsOf(choice).every((slot) => free.has(slot));
}

/** `/dat-lich?gio=2027-01-12T09:00&dai=3` brings the same choice back after signing in. */
export function choiceHref({ start, end }: Span): string {
	const query = new URLSearchParams({
		gio: `${dayKey(start)}T${clock(start)}`,
		dai: String((end - start) / SLOT_MS),
	});
	return `${routes.booking}?${query}`;
}

export function parseChoice(gio: unknown, dai: unknown): Span | null {
	if (typeof gio !== 'string' || typeof dai !== 'string' || !/^\d{1,2}$/.test(dai)) return null;
	const [day, time, ...rest] = gio.split('T');
	const start = rest.length === 0 && time ? atTime(day, time) : null;
	const count = Number(dai);
	if (start === null || count < 1 || count > MAX_SLOTS) return null;
	const choice = { start, end: start + count * SLOT_MS };
	return isDaySpan(choice) ? choice : null;
}

/** The address when a place is a link that is safe to open, or null when it is plain words. */
export function placeHref(place: string): string | null {
	if (!URL.canParse(place)) return null;
	const { protocol, href } = new URL(place);
	return protocol === 'https:' || protocol === 'http:' ? href : null;
}

/** Google Calendar's own "new event" page, filled in; nothing is saved until the guest does. */
export function calendarHref(startAt: string, endAt: string, place: string | null): string {
	const stamp = (iso: string) => iso.replace(/[-:]|\.\d{3}/g, '');
	const query = new URLSearchParams({
		action: 'TEMPLATE',
		text: 'Hẹn với Duy Khánh',
		dates: `${stamp(startAt)}/${stamp(endAt)}`,
		...(place ? { location: place } : {}),
	});
	return `https://calendar.google.com/calendar/render?${query}`;
}
