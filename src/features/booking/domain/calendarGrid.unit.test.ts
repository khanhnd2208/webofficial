import { describe, expect, it } from 'vitest';

import { cellAt, dragSpan, layLanes } from './calendarGrid';
import { atTime } from '../testing/clock';

const DAYS = ['2027-01-11', '2027-01-12', '2027-01-13'];
const span = (from: string, to: string, day = DAYS[0]) => ({
	start: atTime(day, from),
	end: atTime(day, to),
});
/** The cell that starts at a time. */
const cell = (day: number, time: string) => ({
	day,
	row: (atTime(DAYS[day], time) - atTime(DAYS[day], '00:00')) / 1_800_000,
});

describe('week calendar', () => {
	it('finds the cell under the pointer and stays inside the grid', () => {
		const box = { left: 100, top: 50, width: 300, height: 960 };
		expect(cellAt(250, 50 + 20 * 18 + 1, box, 3)).toEqual({ day: 1, row: 18 });
		expect(cellAt(9_999, -20, box, 3)).toEqual({ day: 2, row: 0 });
	});

	it('draws new free time in either direction, within the day it began', () => {
		expect(dragSpan('create', cell(0, '09:00'), cell(2, '10:30'), DAYS, null)).toEqual(
			span('09:00', '11:00'),
		);
		expect(dragSpan('create', cell(0, '10:30'), cell(0, '09:00'), DAYS, null)).toEqual(
			span('09:00', '11:00'),
		);
	});

	it('moves to another day and never over midnight', () => {
		const original = span('09:00', '11:00');
		expect(dragSpan('move', cell(0, '10:00'), cell(1, '11:00'), DAYS, original)).toEqual(
			span('10:00', '12:00', DAYS[1]),
		);
		expect(dragSpan('move', cell(0, '09:00'), cell(0, '23:30'), DAYS, original)).toEqual(
			span('22:00', '24:00'),
		);
	});

	it('resizes either edge down to one half-hour', () => {
		const original = span('09:00', '11:00');
		expect(dragSpan('end', cell(0, '10:30'), cell(0, '12:00'), DAYS, original)).toEqual(
			span('09:00', '12:30'),
		);
		expect(dragSpan('end', cell(0, '10:30'), cell(0, '07:00'), DAYS, original)).toEqual(
			span('09:00', '09:30'),
		);
		expect(dragSpan('start', cell(0, '09:00'), cell(0, '12:00'), DAYS, original)).toEqual(
			span('10:30', '11:00'),
		);
	});

	it('puts overlapping requests side by side and leaves the rest whole', () => {
		const lanes = layLanes([
			span('09:00', '10:00'),
			span('09:30', '10:30'),
			span('10:00', '11:00'),
			span('14:00', '15:00'),
		]);
		expect(lanes.map(({ lane, lanes: of }) => [lane, of])).toEqual([
			[0, 2],
			[1, 2],
			[0, 2],
			[0, 1],
		]);
	});
});
