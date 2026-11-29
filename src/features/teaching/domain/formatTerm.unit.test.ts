import { describe, expect, it } from 'vitest';

import { formatTeachingTerm } from './formatTerm';

describe('formatTeachingTerm', () => {
	it('formats raw uppercase university terms into readable Vietnamese labels', () => {
		expect(formatTeachingTerm('HỌC KỲ 1 - NĂM HỌC 2026 - 2027')).toBe('Học kỳ 1 · 2026–2027');
		expect(formatTeachingTerm('  HỌC KỲ 2  -  NĂM HỌC 2025 - 2026 ')).toBe('Học kỳ 2 · 2025–2026');
		expect(formatTeachingTerm('HỌC KỲ HÈ - NĂM HỌC 2025 - 2026')).toBe('Học kỳ hè · 2025–2026');
	});

	it('normalizes abbreviated and mixed-case variants', () => {
		expect(formatTeachingTerm('HK1 - 2026-2027')).toBe('Học kỳ 1 · 2026–2027');
		expect(formatTeachingTerm('hk 2 / năm học 2025–2026')).toBe('Học kỳ 2 · 2025–2026');
		expect(formatTeachingTerm('Học kỳ 1 · 2026–2027')).toBe('Học kỳ 1 · 2026–2027');
	});

	it('leaves unrelated or custom term strings intact', () => {
		expect(formatTeachingTerm('Spring 2026')).toBe('Spring 2026');
		expect(formatTeachingTerm('E2E xyz')).toBe('E2E xyz');
		expect(formatTeachingTerm('   ')).toBe('');
	});
});
