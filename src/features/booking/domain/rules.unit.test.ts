import { describe, expect, it } from 'vitest';

import {
	bookableSpan,
	cutWindow,
	freeSlots,
	isDaySpan,
	joinWindow,
	LEAD_MS,
	longestRun,
	rangeProblem,
} from './rules';
import { atTime, DAY_MS, SLOT_MS } from './time';

/** Monday 11 January 2027, 04:00 in Vietnam. */
const NOW = atTime('2027-01-11', '04:00')!;
const at = (time: string, day = '2027-01-11') => atTime(day, time)!;
const span = (from: string, to: string, day?: string) => ({
	start: at(from, day),
	end: at(to, day),
});

describe('what a guest may book', () => {
	it('takes a start exactly four hours ahead and refuses one a millisecond sooner', () => {
		const windows = [span('08:00', '10:00')];
		const range = span('08:00', '08:30');
		expect(rangeProblem(range, windows, [], NOW)).toBeNull();
		expect(rangeProblem(range, windows, [], NOW + 1)).toBe('TOO_SOON');
		expect(bookableSpan(NOW).start).toBe(NOW + LEAD_MS);
	});

	it('reaches the 28th day and stops at the start of the 29th', () => {
		const last = span('23:30', '24:00', '2027-02-07');
		const next = span('00:00', '00:30', '2027-02-08');
		expect(rangeProblem(last, [last], [], NOW)).toBeNull();
		expect(rangeProblem(next, [next], [], NOW)).toBe('TOO_FAR');
		expect(freeSlots([last, next], [], NOW)).toEqual([last.start]);
	});

	it('books several half-hours in a row, but not across a gap or an approved appointment', () => {
		const windows = [span('09:00', '11:00'), span('11:30', '12:30')];
		const busy = [span('10:00', '10:30')];
		expect(rangeProblem(span('09:00', '10:00'), windows, busy, NOW)).toBeNull();
		expect(rangeProblem(span('09:30', '10:30'), windows, busy, NOW)).toBe('TAKEN');
		expect(rangeProblem(span('10:30', '12:00'), windows, busy, NOW)).toBe('TAKEN');
		expect(rangeProblem(span('13:00', '13:30'), windows, busy, NOW)).toBe('TAKEN');
	});

	it('lets one appointment start the minute another ends', () => {
		const windows = [span('09:00', '11:00')];
		const busy = [span('09:00', '10:00')];
		expect(freeSlots(windows, busy, NOW)).toEqual([at('10:00'), at('10:30')]);
	});

	it('refuses odd minutes, empty ranges and ranges over midnight', () => {
		expect(isDaySpan({ start: at('09:00') + 60_000, end: at('10:00') })).toBe(false);
		expect(isDaySpan(span('09:00', '09:00'))).toBe(false);
		expect(isDaySpan({ start: at('23:30'), end: at('24:00') + SLOT_MS })).toBe(false);
		expect(isDaySpan(span('23:30', '24:00'))).toBe(true);
	});

	it('counts the half-hours free in a row from a start, within its day', () => {
		const free = new Set(
			freeSlots([span('22:00', '24:00'), span('00:00', '01:00', '2027-01-12')], [], NOW),
		);
		expect(longestRun(at('22:30'), free)).toBe(3);
		expect(longestRun(at('21:00'), free)).toBe(0);
	});
});

describe('drawing free time', () => {
	const window = (id: string, from: string, to: string) => ({ id, ...span(from, to) });

	it('joins what it touches, including a neighbour reached through another', () => {
		const windows = [
			window('a', '08:00', '09:00'),
			window('b', '10:00', '11:00'),
			window('c', '13:00', '14:00'),
		];
		const { joined, result } = joinWindow(windows, span('09:00', '10:00'));
		expect(joined.map(({ id }) => id).sort()).toEqual(['a', 'b']);
		expect(result).toEqual(span('08:00', '11:00'));
	});

	it('never joins across midnight', () => {
		const late = { id: 'late', ...span('23:00', '24:00') };
		const { joined } = joinWindow([late], {
			start: at('00:00', '2027-01-12'),
			end: at('01:00', '2027-01-12'),
		});
		expect(joined).toEqual([]);
	});

	it('cuts the middle, an end, or everything', () => {
		const whole = span('09:00', '12:00');
		expect(cutWindow(whole, span('10:00', '11:00'))).toEqual([
			span('09:00', '10:00'),
			span('11:00', '12:00'),
		]);
		expect(cutWindow(whole, span('08:00', '10:00'))).toEqual([span('10:00', '12:00')]);
		expect(cutWindow(whole, { start: whole.start - DAY_MS, end: whole.end + DAY_MS })).toEqual([]);
		expect(cutWindow(whole, span('12:00', '13:00'))).toEqual([whole]);
	});
});
