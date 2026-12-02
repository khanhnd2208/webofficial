import { describe, expect, it } from 'vitest';

import { pickRandomCase } from './caseDraw';

describe('pickRandomCase', () => {
	const ids = ['a', 'b', 'c', 'd'];

	it('spreads picks over every case', () => {
		expect(pickRandomCase(ids, null, () => 0)).toBe('a');
		expect(pickRandomCase(ids, null, () => 0.75)).toBe('d');
		expect(pickRandomCase(ids, null, () => 0.999)).toBe('d');
	});

	it('never hands back the case just closed when another exists', () => {
		for (const value of [0, 0.3, 0.6, 0.999]) {
			expect(pickRandomCase(ids, 'b', () => value)).not.toBe('b');
		}
		expect(pickRandomCase(['only'], 'only', () => 0.5)).toBe('only');
	});

	it('returns null for an empty list', () => {
		expect(pickRandomCase([], null)).toBeNull();
	});
});
