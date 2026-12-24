import { describe, expect, it } from 'vitest';

import { updateEnrollmentSchema, updateSessionSchema } from './index';

describe('calendar dates', () => {
	it.each(['2026-02-31', '2026-13-45', '2026-02-29'])('rejects %s', (value) => {
		expect(updateSessionSchema.safeParse({ heldOn: value }).success).toBe(false);
		expect(updateEnrollmentSchema.safeParse({ dateOfBirth: value }).success).toBe(false);
	});

	it.each(['2026-12-24', '2028-02-29', null])('accepts %s', (value) => {
		expect(updateSessionSchema.safeParse({ heldOn: value }).success).toBe(true);
		expect(updateEnrollmentSchema.safeParse({ dateOfBirth: value }).success).toBe(true);
	});
});
