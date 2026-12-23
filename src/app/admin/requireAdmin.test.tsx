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
		expect(screen.getByText('Khu quản trị chỉ dành cho admin')).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Về trang chủ' })).toHaveAttribute('href', '/');
	});

	it('points a lecturer to their own classes and names the account in use', async () => {
		auth.mockResolvedValue({ user: { role: 'lecturer', email: 'lan@example.com' } });
		render((await requireAdmin())!);
		expect(screen.getByText('lan@example.com')).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Lớp của tôi' })).toHaveAttribute(
			'href',
			'/my-space/teaching',
		);
	});

	it('lets an admin through', async () => {
		auth.mockResolvedValue({ user: { role: 'admin' } });
		expect(await requireAdmin()).toBeNull();
	});
});
