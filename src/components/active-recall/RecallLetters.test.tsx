import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';

import type { PublicRecallLetter } from '@/features/active-recall/letters/types';

import RecallLetters from './RecallLetters';

const letters: PublicRecallLetter[] = [
	{
		id: 'new',
		title: 'Trước giữa kỳ',
		bodyHtml: '<p>Ôn kỹ <strong>bài 3</strong>.</p>',
		signature: 'Thầy Khánh',
		publishedAt: '2026-12-05T02:00:00.000Z',
		forClass: true,
	},
	{
		id: 'old',
		title: 'Chào mừng',
		bodyHtml: '<p>Chào cả lớp.</p>',
		signature: '',
		publishedAt: '2026-11-01T02:00:00.000Z',
		forClass: false,
	},
];

describe('RecallLetters', () => {
	beforeEach(() => localStorage.clear());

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

		fireEvent.click(within(dialog).getByRole('button', { name: /Cũ hơn/ }));
		expect(within(dialog).getByRole('heading', { name: 'Chào mừng' })).toBeInTheDocument();
		expect(trigger).toHaveAccessibleName('Thư từ giảng viên, 2 thư');
		expect(screen.queryByTestId('recall-letters-dot')).not.toBeInTheDocument();

		fireEvent.click(within(dialog).getByRole('button', { name: 'Đóng thư' }));
		expect(within(dialog).queryByRole('heading')).not.toBeInTheDocument();

		// Reading again later opens the newest letter.
		fireEvent.click(trigger);
		expect(within(dialog).getByRole('heading', { name: 'Trước giữa kỳ' })).toBeInTheDocument();
	});
});
