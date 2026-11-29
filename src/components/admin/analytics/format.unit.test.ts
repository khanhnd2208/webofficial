import { describe, expect, it } from 'vitest';

import {
	analyticsPeriodBounds,
	bucketVietnamTimestamp,
	buildRhythmFromDates,
	computeDelta,
	formatDuration,
	formatPercent,
	formatShortDayVi,
	formatShortDuration,
	toCsv,
} from './format';

describe('analytics formatting & math helpers', () => {
	it('formats durations cleanly in Vietnamese', () => {
		expect(formatDuration(0)).toBe('0 giây');
		expect(formatDuration(45)).toBe('45 giây');
		expect(formatDuration(120)).toBe('2 phút');
		expect(formatDuration(3600)).toBe('1 giờ');
		expect(formatDuration(4500)).toBe('1 giờ 15 phút');
		expect(formatShortDuration(0)).toBe('0p');
		expect(formatShortDuration(35)).toBe('35s');
		expect(formatShortDuration(900)).toBe('15p');
		expect(formatShortDuration(5400)).toBe('1g30p');
	});

	it('computes period-over-period delta accurately', () => {
		expect(computeDelta(0, 0)).toEqual({ diff: 0, percent: 0, direction: 'flat', label: '0%' });
		expect(computeDelta(12, 0)).toEqual({
			diff: 12,
			percent: null,
			direction: 'up',
			label: 'Mới',
		});
		expect(computeDelta(125, 100)).toEqual({
			diff: 25,
			percent: 25,
			direction: 'up',
			label: '+25%',
		});
		expect(computeDelta(75, 100)).toEqual({
			diff: -25,
			percent: -25,
			direction: 'down',
			label: '-25%',
		});
	});

	it('computes matching previous period bounds in Vietnam time', () => {
		const bounds = analyticsPeriodBounds('2026-11-23', '2026-11-29');
		expect(bounds.spanDays).toBe(7);
		expect(bounds.prevStartIso).toBe('2026-11-16');
		expect(bounds.prevEndIso).toBe('2026-11-22');
		expect(bounds.startUtc.toISOString()).toBe('2026-11-22T17:00:00.000Z');
		expect(bounds.endExclusiveUtc.toISOString()).toBe('2026-11-29T17:00:00.000Z');
	});

	it('buckets timestamps into Vietnam weekday (Mon=0..Sun=6) and time slots', () => {
		// 2026-11-29 is Sunday. 12:30 UTC = 19:30 Vietnam (Tối 18-22h => slot 3).
		expect(bucketVietnamTimestamp(new Date('2026-11-29T12:30:00.000Z'))).toEqual({
			weekdayIndex: 6,
			slotIndex: 3,
		});
		// 2026-11-29T17:30Z = 2026-11-30 00:30 Vietnam (Monday => weekday 0, Khuya => slot 4).
		expect(bucketVietnamTimestamp(new Date('2026-11-29T17:30:00.000Z'))).toEqual({
			weekdayIndex: 0,
			slotIndex: 4,
		});
		const rhythm = buildRhythmFromDates([
			new Date('2026-11-29T12:30:00.000Z'),
			new Date('2026-11-29T17:30:00.000Z'),
		]);
		expect(rhythm.total).toBe(2);
		expect(rhythm.weekdays[6]).toBe(1);
		expect(rhythm.weekdays[0]).toBe(1);
		expect(rhythm.slots[3]).toBe(1);
		expect(rhythm.slots[4]).toBe(1);
	});

	it('formats short dates, percentages, and safe CSV rows', () => {
		expect(formatShortDayVi('2026-11-05')).toBe('05/11');
		expect(formatPercent(3, 0)).toBe('—');
		expect(formatPercent(3, 4)).toBe('75%');
		const csv = toCsv(
			['Tên', 'Ghi chú', 'Điểm'],
			[
				['Nguyễn "An", B', '=SUM(A1:A2)', 10],
				['Trần Bình', 'Bình thường', -5],
			],
		);
		expect(csv).toBe(
			'Tên,Ghi chú,Điểm\r\n"Nguyễn ""An"", B",\'=SUM(A1:A2),10\r\nTrần Bình,Bình thường,-5',
		);
	});
});
