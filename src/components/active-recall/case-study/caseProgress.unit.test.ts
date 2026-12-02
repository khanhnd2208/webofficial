import { describe, expect, it } from 'vitest';

import { pickRandomCase } from './caseProgress';

describe('pickRandomCase', () => {
	const ids = ['a', 'b', 'c', 'd'];

	it('prefers unsolved cases', () => {
		const done = new Set(['a', 'b', 'c']);
		expect(pickRandomCase(ids, done, null, () => 0)).toBe('d');
		expect(pickRandomCase(ids, done, null, () => 0.99)).toBe('d');
	});

	it('avoids the case just finished when another exists', () => {
		const done = new Set(ids);
		for (const value of [0, 0.3, 0.6, 0.99]) {
			expect(pickRandomCase(ids, done, 'b', () => value)).not.toBe('b');
		}
		expect(pickRandomCase(['only'], new Set(['only']), 'only', () => 0.5)).toBe('only');
	});

	it('spreads picks over the pool and handles empty lists', () => {
		expect(pickRandomCase(ids, new Set(), null, () => 0)).toBe('a');
		expect(pickRandomCase(ids, new Set(), null, () => 0.75)).toBe('d');
		expect(pickRandomCase([], new Set(), null)).toBeNull();
	});
});
