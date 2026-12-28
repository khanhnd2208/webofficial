import { beforeEach, describe, expect, it, vi } from 'vitest';

import { runSignInSideEffects } from './sideEffects';

const { ensureUserProfile, recordLogin } = vi.hoisted(() => ({
	ensureUserProfile: vi.fn(),
	recordLogin: vi.fn(),
}));
vi.mock('@/services/userProfileService', () => ({ ensureUserProfile }));
vi.mock('@/services/streakService', () => ({ recordLogin }));

const USER = { id: 'u1', email: 'lan@example.com', name: 'Lan' };

describe('runSignInSideEffects', () => {
	beforeEach(() => {
		vi.resetAllMocks();
		vi.spyOn(console, 'info').mockImplementation(() => undefined);
		vi.spyOn(console, 'error').mockImplementation(() => undefined);
	});

	it('records the sign-in, even when the profile could not be saved', async () => {
		ensureUserProfile.mockRejectedValue(new Error('down'));
		await runSignInSideEffects(USER);
		expect(recordLogin).toHaveBeenCalledWith('u1');
	});

	it('never fails the sign-in', async () => {
		recordLogin.mockRejectedValue(new Error('down'));
		await expect(runSignInSideEffects(USER)).resolves.toBeUndefined();
	});
});
