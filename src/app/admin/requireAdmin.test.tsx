import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { requireAdmin } from './requireAdmin';

const { auth } = vi.hoisted(() => ({ auth: vi.fn() }));

vi.mock('@/lib/auth', () => ({ auth }));
vi.mock('next/headers', () => ({
	headers: async () => new Headers({ 'x-pathname': '/admin/inquiries?page=2' }),
}));
vi.mock('next/navigation', () => ({
	redirect: (url: string) => {
		throw new Error(`redirect:${url}`);
	},
}));

describe('requireAdmin', () => {
	beforeEach(() => auth.mockReset());

	it('sends a signed-out visitor to sign-in and back', async () => {
		auth.mockResolvedValue(null);
		await expect(requireAdmin()).rejects.toThrow(
			`redirect:/dang-nhap?from=${encodeURIComponent('/admin/inquiries?page=2')}`,
		);
	});

	it('shows the no-access screen to an account without the role', async () => {
		auth.mockResolvedValue({ user: { role: 'student' } });
		render((await requireAdmin())!);
		expect(screen.getByText('Tài khoản này chưa mở được khu quản trị')).toBeInTheDocument();
	});

	it('lets an admin through', async () => {
		auth.mockResolvedValue({ user: { role: 'admin' } });
		expect(await requireAdmin()).toBeNull();
	});
});
