import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { PublicRecallLetter } from '@/features/active-recall/letters/types';

import RecallLetters from './RecallLetters';

const letters: PublicRecallLetter[] = [
	{
		id: 'new',
		title: 'Trước giữa kỳ',
		bodyHtml: '<p>Ôn kỹ <strong>bài 3</strong>.</p>',
		signature: 'Người chấm điểm hơi gắt,\nThầy Khánh',
		postscript: '(Viết một mạch)',
		musicVideoId: 'dQw4w9WgXcQ',
		publishedAt: '2026-12-05T02:00:00.000Z',
		forClass: true,
	},
	{
		id: 'old',
		title: 'Chào mừng',
		bodyHtml: '<p>Chào cả lớp.</p>',
		signature: '',
		postscript: '',
		musicVideoId: null,
		publishedAt: '2026-11-01T02:00:00.000Z',
		forClass: false,
	},
];

describe('RecallLetters', () => {
	const fetchMock = vi.fn();
	beforeEach(() => {
		localStorage.clear();
		fetchMock.mockReset().mockResolvedValue({ ok: true });
		vi.stubGlobal('fetch', fetchMock);
	});
	const reports = () =>
		fetchMock.mock.calls.map(([, init]) => JSON.parse((init as RequestInit).body as string));

	it('counts letters read before counting began, then each new first open, once', async () => {
		localStorage.setItem('recall-letters:read', JSON.stringify(['old']));
		const { unmount } = render(<RecallLetters letters={letters} classSlug="lop-a" />);
		await waitFor(() =>
			expect(reports()).toEqual([{ letterIds: ['old'], before: true, classSlug: 'lop-a' }]),
		);
		expect(fetchMock.mock.calls[0][0]).toBe('/api/active-recall/letters/opened');

		fireEvent.click(screen.getByTestId('recall-letters-trigger'));
		await waitFor(() =>
			expect(reports()[1]).toEqual({ letterIds: ['new'], before: false, classSlug: 'lop-a' }),
		);
		await waitFor(() =>
			expect(JSON.parse(localStorage.getItem('recall-letters:reported') ?? '[]')).toEqual([
				'old',
				'new',
			]),
		);
		unmount();

		// Coming back, or opening them again, sends nothing more.
		render(<RecallLetters letters={letters} />);
		fireEvent.click(screen.getByTestId('recall-letters-trigger'));
		await new Promise((resolve) => setTimeout(resolve, 0));
		expect(fetchMock).toHaveBeenCalledTimes(2);
	});

	it('renders nothing without letters', () => {
		const { container } = render(<RecallLetters letters={[]} />);
		expect(container).toBeEmptyDOMElement();
	});

	it('opens the newest unread letter, remembers it, and pages to older ones', () => {
		render(<RecallLetters letters={letters} />);
		const trigger = screen.getByTestId('recall-letters-trigger');
		expect(trigger).toHaveAccessibleName('Thư từ giảng viên, 2 thư chưa đọc');
		expect(screen.getByTestId('recall-letters-dot')).toBeInTheDocument();

		fireEvent.click(trigger);
		const dialog = screen.getByTestId('recall-letter-dialog');
		expect(within(dialog).getByRole('heading', { name: 'Trước giữa kỳ' })).toBeInTheDocument();
		expect(within(dialog).getByText('Thầy Khánh')).toBeInTheDocument();
		expect(within(dialog).getByText('Thư gửi lớp')).toBeInTheDocument();
		expect(trigger).toHaveAccessibleName('Thư từ giảng viên, 1 thư chưa đọc');
		expect(within(dialog).getByText('(Viết một mạch)')).toBeInTheDocument();
		expect(within(dialog).getByTestId('recall-letter-music')).toHaveAttribute(
			'src',
			expect.stringContaining('youtube-nocookie.com/embed/dQw4w9WgXcQ'),
		);
		const music = within(dialog).getByRole('button', { name: 'Tắt nhạc' });
		fireEvent.click(music);
		expect(within(dialog).getByRole('button', { name: 'Bật nhạc' })).toBeInTheDocument();

		fireEvent.click(within(dialog).getByRole('button', { name: /Cũ hơn/ }));
		expect(within(dialog).getByRole('heading', { name: 'Chào mừng' })).toBeInTheDocument();
		expect(within(dialog).queryByTestId('recall-letter-music')).not.toBeInTheDocument();
		expect(trigger).toHaveAccessibleName('Thư từ giảng viên, 2 thư');
		expect(screen.queryByTestId('recall-letters-dot')).not.toBeInTheDocument();

		fireEvent.click(within(dialog).getByRole('button', { name: 'Đóng thư' }));
		expect(within(dialog).queryByRole('heading')).not.toBeInTheDocument();

		// Reading again later opens the newest letter.
		fireEvent.click(trigger);
		expect(within(dialog).getByRole('heading', { name: 'Trước giữa kỳ' })).toBeInTheDocument();
	});
});
