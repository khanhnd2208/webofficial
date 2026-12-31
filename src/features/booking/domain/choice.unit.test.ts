import { describe, expect, it } from 'vitest';

import { calendarHref, choiceHref, parseChoice, placeHref, toggleSlot } from './choice';
import { atTime } from '../testing/clock';

const at = (time: string, day = '2027-01-12') => atTime(day, time);
const span = (from: string, to: string) => ({ start: at(from), end: at(to) });

describe('choosing half-hours', () => {
	it('grows from either side, one tap at a time', () => {
		const one = toggleSlot(null, at('09:00'));
		expect(one).toEqual(span('09:00', '09:30'));
		const two = toggleSlot(one, at('09:30'));
		expect(two).toEqual(span('09:00', '10:00'));
		expect(toggleSlot(two, at('08:30'))).toEqual(span('08:30', '10:00'));
	});

	it('drops a half-hour when it is tapped again', () => {
		const choice = span('09:00', '10:30');
		expect(toggleSlot(choice, at('10:00'))).toEqual(span('09:00', '10:00'));
		expect(toggleSlot(choice, at('09:30'))).toEqual(span('09:00', '09:30'));
		expect(toggleSlot(choice, at('09:00'))).toEqual(span('09:30', '10:30'));
		expect(toggleSlot(span('09:00', '09:30'), at('09:00'))).toBeNull();
	});

	it('starts again for a time that does not touch, or on another day', () => {
		const choice = span('09:00', '10:00');
		expect(toggleSlot(choice, at('14:00'))).toEqual(span('14:00', '14:30'));
		expect(toggleSlot(span('23:30', '24:00'), at('00:00', '2027-01-13'))?.start).toBe(
			at('00:00', '2027-01-13'),
		);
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
