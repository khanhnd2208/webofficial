import { describe, expect, it } from 'vitest';

import { teacherScope, teachingViewer, withoutPrivateStudentFields } from './viewer';

describe('teachingViewer', () => {
	it('lets admins see everything and limits lecturers to their own id', () => {
		const admin = teachingViewer({ id: 'a', role: 'admin' });
		const lecturer = teachingViewer({ id: 'l', role: 'lecturer' });
		expect(teacherScope(admin!)).toBeUndefined();
		expect(teacherScope(lecturer!)).toBe('l');
	});

	it('gives no access to students, unknown roles or a lecturer without an id', () => {
		expect(teachingViewer({ id: 's', role: 'student' })).toBeNull();
		expect(teachingViewer({ id: 't', role: 'teacher' })).toBeNull();
		expect(teachingViewer({ role: 'lecturer' })).toBeNull();
	});
});

describe('withoutPrivateStudentFields', () => {
	it('blanks private fields at any depth and keeps the rest', () => {
		const day = new Date('2026-12-22T00:00:00.000Z');
		const input = { rows: [{ name: 'An', email: 'a@b.c', phone: '09', dateOfBirth: day }], day };
		expect(withoutPrivateStudentFields(input)).toEqual({
			rows: [{ name: 'An', email: null, phone: null, dateOfBirth: null }],
			day,
		});
		expect(input.rows[0]!.email).toBe('a@b.c');
	});
});
