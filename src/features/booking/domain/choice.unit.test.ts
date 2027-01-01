import { describe, expect, it } from 'vitest';

import { calendarHref, choiceHref, parseChoice, placeHref, spanFrom } from './choice';
import { atTime } from '../testing/clock';

const at = (time: string, day = '2027-01-12') => atTime(day, time);
const span = (from: string, to: string) => ({ start: at(from), end: at(to) });

describe('choosing a start', () => {
	const free = new Set(['09:00', '09:30', '10:00', '14:00'].map((time) => at(time)));

	it('takes the length wanted, cut to what is free in a row', () => {
		expect(spanFrom(at('09:00'), 2, free)).toEqual(span('09:00', '10:00'));
		expect(spanFrom(at('09:30'), 4, free)).toEqual(span('09:30', '10:30'));
		expect(spanFrom(at('14:00'), 2, free)).toEqual(span('14:00', '14:30'));
	});

	it('is nothing when the start itself is taken', () => {
		expect(spanFrom(at('11:00'), 1, free)).toBeNull();
	});
});

describe('the choice in the address', () => {
	it('comes back the same', () => {
		const choice = span('09:00', '10:30');
		const query = new URLSearchParams(choiceHref(choice).split('?')[1]);
		expect(parseChoice(query.get('gio'), query.get('dai'))).toEqual(choice);
	});

	it.each([
		[undefined, undefined],
		['2027-02-30T09:00', '1'],
		['2027-01-12T09:10', '1'],
		['2027-01-12T09:00', '0'],
		['2027-01-12T09:00', '49'],
		['2027-01-12T23:30', '2'],
		[['2027-01-12T09:00'], '1'],
	])('ignores %s × %s', (gio, dai) => {
		expect(parseChoice(gio, dai)).toBeNull();
	});
});

describe('links', () => {
	it('opens only web addresses', () => {
		expect(placeHref('https://meet.example/x')).toBe('https://meet.example/x');
		expect(placeHref('javascript:alert(1)')).toBeNull();
		expect(placeHref('Phòng 201, nhà A')).toBeNull();
	});

	it('fills in a calendar event in UTC', () => {
		const url = new URL(calendarHref('2027-01-12T02:00:00.000Z', '2027-01-12T03:30:00.000Z', null));
		expect(url.searchParams.get('dates')).toBe('20270112T020000Z/20270112T033000Z');
	});
});
