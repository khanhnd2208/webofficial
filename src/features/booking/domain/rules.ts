/**
 * What may be booked. Free time is drawn by the owner as windows; an approved appointment takes
 * its time out of them, a request still waiting for an answer does not.
 */

import { DAY_MS, SLOT_MS, dayKey, startOfDay } from './time';

export const LEAD_MS = 4 * 60 * 60_000;
/** Four weeks, counted in calendar days from today. */
export const HORIZON_DAYS = 28;
/** How far ahead the owner may draw free time. */
export const OWNER_HORIZON_DAYS = 180;
export const MAX_REPEAT_WEEKS = 12;
export const NOTE_MAX = 400;
export const PLACE_MAX = 200;
export const MESSAGE_MAX = 300;

/** Half-open, in milliseconds. */
export interface Span {
	start: number;
	end: number;
}

export function overlaps(a: Span, b: Span): boolean {
	return a.start < b.end && b.start < a.end;
}

export function isAligned(instant: number): boolean {
	return Number.isInteger(instant) && instant % SLOT_MS === 0;
}

/** A whole number of half-hour slots inside one Vietnam day (ending at midnight is allowed). */
export function isDaySpan({ start, end }: Span): boolean {
	return isAligned(start) && isAligned(end) && start < end && dayKey(start) === dayKey(end - 1);
}

/** The half-open time a guest may book in: at least four hours ahead, within four weeks. */
export function bookableSpan(now: number): Span {
	return { start: now + LEAD_MS, end: startOfDay(now) + HORIZON_DAYS * DAY_MS };
}

/** Every free half-hour a guest can still choose, in order. */
export function freeSlots(windows: readonly Span[], busy: readonly Span[], now: number): number[] {
	const bookable = bookableSpan(now);
	const slots = new Set<number>();
	for (const window of windows) {
		for (let start = window.start; start + SLOT_MS <= window.end; start += SLOT_MS) {
			const slot = { start, end: start + SLOT_MS };
			if (start < bookable.start || slot.end > bookable.end) continue;
			if (!busy.some((taken) => overlaps(slot, taken))) slots.add(start);
		}
	}
	return [...slots].sort((a, b) => a - b);
}

export type RangeProblem = 'INVALID' | 'TOO_SOON' | 'TOO_FAR' | 'TAKEN';

/** Why a guest cannot have this time, or null when they can. */
export function rangeProblem(
	range: Span,
	windows: readonly Span[],
	busy: readonly Span[],
	now: number,
): RangeProblem | null {
	if (!isDaySpan(range)) return 'INVALID';
	const bookable = bookableSpan(now);
	if (range.start < bookable.start) return 'TOO_SOON';
	if (range.end > bookable.end) return 'TOO_FAR';
	const free = new Set(freeSlots(windows, busy, now));
	for (let slot = range.start; slot < range.end; slot += SLOT_MS) {
		if (!free.has(slot)) return 'TAKEN';
	}
	return null;
}

/** How many half-hours in a row are free from this start, within its day. */
export function longestRun(start: number, free: ReadonlySet<number>): number {
	const day = dayKey(start);
	let count = 0;
	while (free.has(start + count * SLOT_MS) && dayKey(start + count * SLOT_MS) === day) count += 1;
	return count;
}

/** Adds a span to a set of windows, joining whatever it touches on the same day. */
export function joinWindow<T extends Span>(
	windows: readonly T[],
	added: Span,
): { joined: T[]; result: Span } {
	const joined: T[] = [];
	let result = { ...added };
	// Joining one neighbour can bring the span up against another.
	for (let grew = true; grew; ) {
		grew = false;
		for (const window of windows) {
			if (joined.includes(window)) continue;
			const touches = window.start <= result.end && result.start <= window.end;
			if (!touches || dayKey(window.start) !== dayKey(added.start)) continue;
			joined.push(window);
			result = {
				start: Math.min(result.start, window.start),
				end: Math.max(result.end, window.end),
			};
			grew = true;
		}
	}
	return { joined, result };
}

/** What is left of a window once a span is cut out of it. */
export function cutWindow(window: Span, cut: Span): Span[] {
	if (!overlaps(window, cut)) return [{ start: window.start, end: window.end }];
	return [
		{ start: window.start, end: cut.start },
		{ start: cut.end, end: window.end },
	].filter((part) => part.start < part.end);
}
