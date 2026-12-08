import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { RecallClosurePanel } from './RecallClosurePanel';

const mocks = vi.hoisted(() => ({ teachingApi: vi.fn() }));

vi.mock('next/navigation', () => ({
	useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock('@/components/teaching/admin/api', () => ({
	teachingApi: mocks.teachingApi,
	AdminApiError: class AdminApiError extends Error {},
}));

const open = { closedFrom: null, closedUntil: null, closedNow: false };

describe('RecallClosurePanel', () => {
	afterEach(() => vi.clearAllMocks());

	it('closes now until the chosen Vietnam time', async () => {
		const until = new Date(Date.now() + 2 * 60 * 60 * 1000);
		const local = new Date(until.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 16);
		const reopensAt = new Date(`${local}:00+07:00`).toISOString();
		mocks.teachingApi.mockResolvedValue({
			closedFrom: null,
			closedUntil: reopensAt,
			closedNow: true,
		});

		render(<RecallClosurePanel courseId="course-1" initial={open} />);
		expect(screen.getByTestId('recall-closure-status')).toHaveTextContent('Đang mở');

		fireEvent.change(screen.getByLabelText(/Tự mở lại lúc/), { target: { value: local } });
		fireEvent.click(screen.getByRole('button', { name: 'Lưu lịch đóng' }));

		await waitFor(() =>
			expect(mocks.teachingApi).toHaveBeenCalledWith(
				'/api/admin/teaching/courses/course-1/recall-closure',
				{ method: 'PUT', body: JSON.stringify({ closedFrom: null, closedUntil: reopensAt }) },
			),
		);
		expect(await screen.findByText(/Đang đóng · tự mở lại lúc/)).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Mở lại ngay' })).toBeInTheDocument();
	});

	it('refuses a reopen time in the past', () => {
		render(<RecallClosurePanel courseId="course-1" initial={open} />);
		fireEvent.change(screen.getByLabelText(/Tự mở lại lúc/), {
			target: { value: '2020-01-01T10:00' },
		});
		fireEvent.click(screen.getByRole('button', { name: 'Lưu lịch đóng' }));
		expect(screen.getByRole('alert')).toHaveTextContent('Giờ mở lại đã qua');
		expect(mocks.teachingApi).not.toHaveBeenCalled();
	});

	it('reopens immediately by clearing the schedule', async () => {
		mocks.teachingApi.mockResolvedValue(open);
		render(
			<RecallClosurePanel
				courseId="course-1"
				initial={{ closedFrom: null, closedUntil: '2099-01-01T04:00:00.000Z', closedNow: true }}
			/>,
		);
		expect(screen.getByTestId('recall-closure-status')).toHaveTextContent(
			'Đang đóng · tự mở lại lúc 11:00, 01/01/2099',
		);
		fireEvent.click(screen.getByRole('button', { name: 'Mở lại ngay' }));
		await waitFor(() =>
			expect(mocks.teachingApi).toHaveBeenCalledWith(
				'/api/admin/teaching/courses/course-1/recall-closure',
				{ method: 'PUT', body: JSON.stringify({ closedFrom: null, closedUntil: null }) },
			),
		);
		expect(await screen.findByText('Đang mở')).toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Mở lại ngay' })).toBeNull();
	});
});
