import type { JWT } from 'next-auth/jwt';
import { describe, expect, it } from 'vitest';

import { ROLE_RECHECK_SECONDS, applyStoredRole, needsRoleRecheck } from './roleFreshness';

const NOW = 1_800_000_000;

function adminToken(overrides: Partial<JWT> = {}): JWT {
	return { sub: 'u1', email: 'teacher@example.com', role: 'admin', ...overrides };
}

describe('needsRoleRecheck', () => {
	it('rechecks an admin token never checked or checked too long ago', () => {
		expect(needsRoleRecheck(adminToken(), NOW)).toBe(true);
		expect(needsRoleRecheck(adminToken({ roleCheckedAt: NOW - ROLE_RECHECK_SECONDS }), NOW)).toBe(
			true,
		);
	});

	it('trusts a recently checked token', () => {
		expect(needsRoleRecheck(adminToken({ roleCheckedAt: NOW - 60 }), NOW)).toBe(false);
	});

	it('gives a student the lecturer role an admin granted while they were signed in', () => {
		const token = adminToken({ role: 'student', roleCheckedAt: NOW - ROLE_RECHECK_SECONDS });
		expect(needsRoleRecheck(token, NOW)).toBe(true);
		expect(applyStoredRole(token, { status: 'found', role: 'lecturer' }, NOW).role).toBe(
			'lecturer',
		);
	});
});

describe('applyStoredRole', () => {
	it('drops admin from a renewed session after the account is demoted', () => {
		const token = adminToken({ roleCheckedAt: NOW - ROLE_RECHECK_SECONDS });
		expect(needsRoleRecheck(token, NOW)).toBe(true);
		applyStoredRole(token, { status: 'found', role: 'student' }, NOW);
		expect(token.role).toBe('student');
		expect(token.roleCheckedAt).toBe(NOW);
		expect(needsRoleRecheck(token, NOW + ROLE_RECHECK_SECONDS - 1)).toBe(false);
		// Checked again later, so a role given back reaches the same session.
		expect(needsRoleRecheck(token, NOW + ROLE_RECHECK_SECONDS)).toBe(true);
	});

	it('rechecks a lecturer and drops the role once an admin takes it back', () => {
		const token = adminToken({ role: 'lecturer' });
		expect(needsRoleRecheck(token, NOW)).toBe(true);
		expect(applyStoredRole(token, { status: 'found', role: 'lecturer' }, NOW).role).toBe(
			'lecturer',
		);
		expect(applyStoredRole(token, { status: 'found', role: 'student' }, NOW).role).toBe('student');
	});

	it('reads the retired teacher role as a student', () => {
		expect(applyStoredRole(adminToken(), { status: 'found', role: 'teacher' }, NOW).role).toBe(
			'student',
		);
	});

	it('drops admin when the account no longer exists', () => {
		const token = applyStoredRole(adminToken(), { status: 'found', role: undefined }, NOW);
		expect(token.role).toBe('student');
	});

	it('keeps allowlisted and still-promoted admins', () => {
		expect(
			applyStoredRole(
				adminToken({ email: 'khanhnd2208@gmail.com' }),
				{ status: 'found', role: 'student' },
				NOW,
			).role,
		).toBe('admin');
		expect(applyStoredRole(adminToken(), { status: 'found', role: 'admin' }, NOW).role).toBe(
			'admin',
		);
	});

	it('keeps the token unstamped when the lookup fails, so the next request retries', () => {
		const token = applyStoredRole(adminToken(), { status: 'failed' }, NOW);
		expect(token.role).toBe('admin');
		expect(token.roleCheckedAt).toBeUndefined();
	});
});
