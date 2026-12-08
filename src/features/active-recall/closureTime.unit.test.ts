import { describe, expect, it } from 'vitest';

import { formatVnTime, isoToVnInput, vnInputToIso } from './closureTime';

describe('closureTime', () => {
	it('round-trips Vietnam time through ISO', () => {
		expect(vnInputToIso('2026-12-08T11:00')).toBe('2026-12-08T04:00:00.000Z');
		expect(isoToVnInput('2026-12-08T04:00:00.000Z')).toBe('2026-12-08T11:00');
	});

	it('crosses midnight in Vietnam time', () => {
		expect(isoToVnInput('2026-12-08T18:30:00.000Z')).toBe('2026-12-09T01:30');
	});

	it('rejects empty or malformed input', () => {
		expect(vnInputToIso('')).toBeNull();
		expect(vnInputToIso('2026-12-08')).toBeNull();
		expect(isoToVnInput(null)).toBe('');
	});

	it('formats for display', () => {
		expect(formatVnTime('2026-12-08T04:00:00.000Z')).toBe('11:00, 08/12/2026');
	});
});
