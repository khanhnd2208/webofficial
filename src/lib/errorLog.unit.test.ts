import { describe, expect, it } from 'vitest';

import { describeUnexpectedError } from './errorLog';

describe('describeUnexpectedError', () => {
	it('keeps the name, code, reason and place of the error', () => {
		const error = Object.assign(new TypeError('value.trim is not a function'), { code: 'E1' });
		const summary = describeUnexpectedError(error);
		expect(summary).toMatchObject({
			name: 'TypeError',
			message: 'value.trim is not a function',
			code: 'E1',
		});
		expect(summary.at[0]).toMatch(/^at /);
	});

	it('leaves out the query Prisma prints above its reason, and masks personal details', () => {
		const error = new Error(
			'Invalid `create()` invocation:\n{ givenName: "Lan" }\nDuplicate lan@example.com 0912345678',
		);
		const summary = describeUnexpectedError(error);
		expect(summary.message).toBe('Duplicate [email] [number]');
		expect(JSON.stringify(summary)).not.toContain('Lan');
	});

	it('handles thrown values that are not errors', () => {
		expect(describeUnexpectedError('boom')).toEqual({ name: 'Error', message: 'boom', at: [] });
		expect(describeUnexpectedError(undefined).message).toBe('undefined');
	});
});
