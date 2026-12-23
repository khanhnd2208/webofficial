import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { adminFetch } from '@/lib/admin/client';
import type { UserListItem } from '@/services/userManagementService';
import type { UserRole } from '@/types/user';

import UsersTable from './UsersTable';

vi.mock('next/navigation', () => ({
	usePathname: () => '/admin/users',
	useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
vi.mock('@/lib/admin/client', () => ({ adminFetch: vi.fn() }));

const fetchMock = vi.mocked(adminFetch);

function user(role: UserRole, classes: string[] = []): UserListItem {
	return {
		id: 'u1',
		name: 'Cô Lan',
		email: 'lan@example.com',
		role,
		createdAt: null,
		currentStreak: 0,
		longestStreak: 0,
		lastActive: null,
		teachingClasses: classes.map((label) => ({ id: label, label, archived: false })),
	};
}

function choose(item: UserListItem, role: UserRole) {
	render(
		<UsersTable
			result={{ users: [item], total: 1, page: 1, pageSize: 20, totalPages: 1 }}
			currentSearch=""
			currentRole="all"
			currentSortBy="createdAt"
			currentSortDir="desc"
		/>,
	);
	fireEvent.change(screen.getByLabelText('Vai trò của Cô Lan'), { target: { value: role } });
}

describe('UsersTable role change', () => {
	beforeEach(() => {
		fetchMock.mockReset();
		fetchMock.mockResolvedValue({} as never);
	});

	it('makes a student a lecturer at once and says what comes next', async () => {
		choose(user('student'), 'lecturer');
		expect(await screen.findByRole('status')).toHaveTextContent('Cô Lan đã là giáo viên');
		expect(fetchMock).toHaveBeenCalledWith('/api/admin/users/u1/role', {
			method: 'PATCH',
			body: JSON.stringify({ role: 'lecturer' }),
		});
	});

	it('asks before giving admin, and changes nothing when the answer is no', async () => {
		choose(user('student'), 'admin');
		expect(await screen.findByText('Cấp quyền Admin cho Cô Lan?')).toBeVisible();
		await act(async () => fireEvent.click(screen.getByRole('button', { name: /^Hu[ỷy]/ })));
		expect(fetchMock).not.toHaveBeenCalled();
		expect(screen.getByLabelText('Vai trò của Cô Lan')).toHaveValue('student');
	});

	it('names the classes that go back to the admin before removing a lecturer', async () => {
		choose(user('lecturer', ['HRM · 39-01', 'HRM · 39-02']), 'student');
		expect(await screen.findByText(/2 lớp.*HRM · 39-01, HRM · 39-02/)).toBeVisible();
		fireEvent.click(screen.getByRole('button', { name: 'Bỏ quyền giáo viên' }));
		await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
	});

	it('shows why a change failed and leaves the control usable', async () => {
		fetchMock.mockRejectedValue(new Error('Không thể tự thay đổi role của chính mình'));
		choose(user('lecturer'), 'student');
		expect(await screen.findByRole('alert')).toHaveTextContent('Không thể tự thay đổi');
		expect(screen.getByLabelText('Vai trò của Cô Lan')).toBeEnabled();
	});
});
