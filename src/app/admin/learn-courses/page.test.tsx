import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const auth = vi.hoisted(() => vi.fn());
const list = vi.hoisted(() => vi.fn());
vi.mock('@/lib/auth', () => ({ auth }));
vi.mock('@/features/learn/adminCatalog', () => ({ listLearnCoursesForAdmin: list }));
vi.mock('next/headers', () => ({
	headers: async () => new Headers({ 'x-pathname': '/admin/learn-courses' }),
}));
vi.mock('next/navigation', () => ({
	redirect: (url: string) => {
		throw new Error('redirect:' + url);
	},
	useRouter: () => ({ push: vi.fn() }),
}));

import AdminLearnCoursesPage from './page';

describe('AdminLearnCoursesPage', () => {
	beforeEach(() => {
		list.mockReset().mockResolvedValue([]);
	});

	it('sends a signed-out visitor to sign in without loading courses', async () => {
		auth.mockResolvedValue(null);
		await expect(AdminLearnCoursesPage()).rejects.toThrow(
			'redirect:/dang-nhap?from=%2Fadmin%2Flearn-courses',
		);
		expect(list).not.toHaveBeenCalled();
	});

	it('refuses a learner without loading courses', async () => {
		auth.mockResolvedValue({ user: { role: 'student' } });
		await AdminLearnCoursesPage();
		expect(list).not.toHaveBeenCalled();
	});

	it('shows the list to an admin', async () => {
		auth.mockResolvedValue({ user: { role: 'admin' } });
		render(await AdminLearnCoursesPage());
		expect(screen.getByRole('heading', { name: 'Khóa học tự học' })).toBeInTheDocument();
		expect(screen.getByText('Chưa có khóa học nào')).toBeInTheDocument();
	});
});
