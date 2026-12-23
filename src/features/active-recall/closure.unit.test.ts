import { describe, expect, it } from 'vitest';

import {
	isRecallClosed,
	recallClosure,
	recallClosureScheduleSchema,
	recallLettersCourseWhere,
	recallOpenCourseWhere,
} from './closure';

const now = new Date('2026-12-08T03:00:00.000Z');
const at = (iso: string) => new Date(iso);

describe('isRecallClosed', () => {
	it('is open with no schedule', () => {
		expect(isRecallClosed({ recallClosedFrom: null, recallClosedUntil: null }, now)).toBe(false);
	});

	it('closes now until the reopen time', () => {
		const window = { recallClosedFrom: null, recallClosedUntil: at('2026-12-08T04:00:00.000Z') };
		expect(isRecallClosed(window, now)).toBe(true);
		expect(isRecallClosed(window, at('2026-12-08T04:00:00.000Z'))).toBe(false);
	});

	it('stays open before a scheduled close', () => {
		const window = {
			recallClosedFrom: at('2026-12-08T05:00:00.000Z'),
			recallClosedUntil: at('2026-12-08T06:00:00.000Z'),
		};
		expect(isRecallClosed(window, now)).toBe(false);
		expect(isRecallClosed(window, at('2026-12-08T05:30:00.000Z'))).toBe(true);
	});

	it('stays closed with no reopen time', () => {
		const window = { recallClosedFrom: at('2026-12-01T00:00:00.000Z'), recallClosedUntil: null };
		expect(isRecallClosed(window, now)).toBe(true);
	});
});

describe('recallClosure', () => {
	it('reports when the course reopens', () => {
		expect(
			recallClosure(
				{ recallClosedFrom: null, recallClosedUntil: at('2026-12-08T04:00:00.000Z') },
				now,
			),
		).toEqual({ closed: true, reopensAt: '2026-12-08T04:00:00.000Z' });
	});

	it('says goodbye for an ended course, with or without a schedule', () => {
		const open = { recallClosedFrom: null, recallClosedUntil: null };
		expect(recallClosure({ ...open, endedAt: at('2026-12-01T00:00:00.000Z') }, now)).toEqual({
			closed: true,
			reopensAt: null,
			ended: true,
		});
		const closed = { ...open, recallClosedUntil: at('2026-12-09T00:00:00.000Z') };
		expect(recallClosure({ ...closed, endedAt: now }, now)).toMatchObject({ ended: true });
		expect(recallClosure({ ...open, endedAt: null }, now)).toEqual({ closed: false });
	});
});

describe('course filters', () => {
	it('keeps ended courses out of learner reads but lets their letters through', () => {
		expect(recallOpenCourseWhere(now).AND).toContainEqual({ endedAt: null });
		expect(recallLettersCourseWhere(now).OR).toContainEqual({ endedAt: { not: null } });
	});
});

describe('recallClosureScheduleSchema', () => {
	it('rejects a reopen time before the close time', () => {
		const result = recallClosureScheduleSchema.safeParse({
			closedFrom: '2026-12-08T05:00:00.000Z',
			closedUntil: '2026-12-08T04:00:00.000Z',
		});
		expect(result.success).toBe(false);
	});

	it('accepts clearing the schedule', () => {
		expect(
			recallClosureScheduleSchema.safeParse({ closedFrom: null, closedUntil: null }).success,
		).toBe(true);
	});
});
