import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { TeachingRoleGranted } from './TeachingRoleGranted';

const mocks = vi.hoisted(() => ({ update: vi.fn(), getSession: vi.fn(), replace: vi.fn() }));
vi.mock('next-auth/react', () => ({
	useSession: () => ({ status: 'authenticated', update: mocks.update }),
	getSession: mocks.getSession,
}));
vi.mock('@/lib/auth/signOutTo', () => ({ signOutTo: vi.fn() }));

describe('TeachingRoleGranted', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		vi.useFakeTimers();
		vi.stubGlobal('location', { ...window.location, replace: mocks.replace });
	});
	afterEach(() => {
		vi.useRealTimers();
		vi.unstubAllGlobals();
	});

	it('tries again when a late session read put the old role back, then opens the page', async () => {
		mocks.getSession
			.mockResolvedValueOnce({ user: { role: 'student' } })
			.mockResolvedValue({ user: { role: 'lecturer' } });
		render(<TeachingRoleGranted from="/my-space/teaching" />);
		await act(() => vi.advanceTimersByTimeAsync(3000));
		expect(mocks.update).toHaveBeenCalledTimes(2);
		// Without data next-auth does not ask the server for the role again.
		expect(mocks.update).toHaveBeenCalledWith({});
		expect(mocks.replace).toHaveBeenCalledWith('/my-space/teaching');
	});

	it('offers a fresh sign-in when the role never arrives', async () => {
		mocks.getSession.mockResolvedValue({ user: { role: 'student' } });
		render(<TeachingRoleGranted from="/my-space/teaching" />);
		await act(() => vi.advanceTimersByTimeAsync(5000));
		expect(mocks.replace).not.toHaveBeenCalled();
		expect(screen.getByRole('button', { name: 'Đăng nhập lại' })).toBeVisible();
	});
});
