import { describe, expect, it } from 'vitest';

import {
	addDays,
	atTime,
	clock,
	dayKey,
	dayLabel,
	daysAwayLabel,
	dayStart,
	durationLabel,
	monthLabel,
	rangeLabel,
	weekStart,
} from './time';

describe('Vietnam time', () => {
	it('changes day at 17:00 UTC', () => {
		expect(dayKey('2027-01-11T16:59:59.999Z')).toBe('2027-01-11');
		expect(dayKey('2027-01-11T17:00:00.000Z')).toBe('2027-01-12');
		expect(clock('2027-01-11T17:00:00.000Z')).toBe('00:00');
	});

	it('crosses months, years and leap days', () => {
		expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
		expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
		expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
	});

	it('refuses dates and times that do not exist instead of rolling over', () => {
		expect(dayStart('2027-02-29')).toBeNull();
		expect(dayStart('2027-13-01')).toBeNull();
		expect(dayStart('11/01/2027')).toBeNull();
		expect(atTime('2027-01-11', '09:75')).toBeNull();
		expect(atTime('2027-01-11', '24:30')).toBeNull();
		expect(atTime('2027-01-11', '24:00')).toBe(dayStart('2027-01-12'));
	});

	it('counts days away by the Vietnam calendar, not by hours', () => {
		const late = atTime('2027-01-11', '23:30')!;
		expect(daysAwayLabel(late, atTime('2027-01-11', '23:59')!)).toBe('Hôm nay');
		expect(daysAwayLabel(late, atTime('2027-01-12', '00:30')!)).toBe('Ngày mai');
		expect(daysAwayLabel(late, atTime('2027-01-16', '08:00')!)).toBe('Còn 5 ngày');
	});

	it('starts the week on Monday', () => {
		expect(weekStart('2027-01-11')).toBe('2027-01-11');
		expect(weekStart('2027-01-17')).toBe('2027-01-11');
		expect(weekStart('2027-01-03')).toBe('2026-12-28');
	});

	it('writes labels the same whatever the device zone', () => {
		expect(dayLabel('2027-01-11')).toBe('Thứ Hai, 11 tháng 1');
		expect(dayLabel('2027-01-17', { year: true })).toBe('Chủ nhật, 17 tháng 1 năm 2027');
		expect(rangeLabel('2027-01-11T16:00:00Z', '2027-01-11T17:00:00Z')).toBe('23:00 – 24:00');
		expect(monthLabel('2027-01-25', '2027-01-31')).toBe('Tháng 1 năm 2027');
		expect(monthLabel('2027-01-30', '2027-02-05')).toBe('Tháng 1 – 2 năm 2027');
		expect(durationLabel(90)).toBe('1 giờ 30 phút');
	});
});
