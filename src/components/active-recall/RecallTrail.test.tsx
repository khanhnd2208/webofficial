import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import ActiveRecallPlayer from './ActiveRecallPlayer';
import { RecallTrail } from './RecallTrail';
import { deck } from './studyDeck.fixture';
vi.mock('./useRecallStudy', () => ({ useRecallStudy: () => vi.fn() }));
const openMenu = () => fireEvent.click(screen.getByRole('button', { name: 'Tùy chọn' }));
const stored = () => JSON.parse(localStorage.getItem('active-recall:deck-1') ?? '{}');
beforeEach(() => localStorage.clear());
it('groups long decks while preserving exact counts', () => {
	render(
		<RecallTrail
			ids={Array.from({ length: 100 }, (_, i) => String(i))}
			known={new Set(['0'])}
			again={new Set(['1', '2'])}
		/>,
	);
	expect(
		screen.getByRole('img', { name: /1 đã nhớ, 2 cần ôn, 97 chưa chấm/ }).children,
	).toHaveLength(3);
});
it('separates skipped cards from explicit review marks and can practise just the latter', () => {
	render(<ActiveRecallPlayer deck={deck} />);
	expect(screen.getByRole('img', { name: /2 chưa chấm/ })).toBeVisible();
	fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }));
	fireEvent.click(screen.getByRole('button', { name: 'Chưa nhớ' }));
	expect(stored().again).toEqual(['a']);
	fireEvent.click(screen.getByRole('button', { name: 'Hoàn thành' }));
	expect(screen.getByRole('img', { name: /1 cần ôn, 1 chưa chấm/ })).toBeVisible();
	fireEvent.click(screen.getByRole('button', { name: 'Ôn riêng 1 thẻ đã đánh dấu' }));
	expect(screen.getByText('1/1')).toBeVisible();
	expect(screen.getByText('Question one')).toBeVisible();
	fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }));
	fireEvent.click(screen.getByRole('button', { name: 'Đã nhớ' }));
	expect(stored().again).toEqual([]);
	expect(stored().known).toEqual(['a']);
});
it('returns from a quick review to the card that was interrupted', () => {
	localStorage.setItem('active-recall:deck-1', JSON.stringify({ again: ['a'] }));
	render(<ActiveRecallPlayer deck={deck} />);
	fireEvent.click(screen.getByRole('button', { name: 'Thẻ tiếp theo' }));
	fireEvent.click(screen.getByRole('button', { name: 'Ôn ngay 1 thẻ cần ôn' }));
	expect(screen.getByText('Question one')).toBeVisible();
	fireEvent.click(screen.getByRole('button', { name: /Học cả bộ/ }));
	expect(screen.getByText('Question two')).toBeVisible();
});
it('can reset a deck with only review marks and ignores removed cards', () => {
	localStorage.setItem('active-recall:deck-1', JSON.stringify({ again: ['b', 'removed'] }));
	render(<ActiveRecallPlayer deck={deck} />);
	fireEvent.click(screen.getByRole('button', { name: 'Ôn ngay 1 thẻ cần ôn' }));
	expect(screen.getByText('Question two')).toBeVisible();
	openMenu();
	fireEvent.click(screen.getByRole('button', { name: /Xoá tiến độ/ }));
	fireEvent.click(screen.getByRole('button', { name: 'Bấm lần nữa để xoá' }));
	expect(stored().again).toEqual([]);
	expect(screen.getByText('1/2')).toBeVisible();
});

it('does not show a zero stamp for an ungraded run', () => {
	render(<ActiveRecallPlayer deck={deck} />);
	fireEvent.click(screen.getByRole('button', { name: 'Thẻ tiếp theo' }));
	fireEvent.click(screen.getByRole('button', { name: 'Hoàn thành' }));
	expect(screen.queryByText('0%')).not.toBeInTheDocument();
	expect(screen.getByText('Chưa chấm')).toBeVisible();
});

it('reserves 100% for a fully remembered deck', () => {
	const cards = Array.from({ length: 201 }, (_, i) => ({ ...deck.cards[0]!, id: String(i) }));
	localStorage.setItem(
		'active-recall:deck-1',
		JSON.stringify({ known: cards.slice(1).map((card) => card.id) }),
	);
	render(<ActiveRecallPlayer deck={{ ...deck, cards }} />);
	fireEvent.click(screen.getByRole('button', { name: 'Hiện đáp án' }));
	fireEvent.click(screen.getByRole('button', { name: 'Chưa nhớ' }));
	fireEvent.click(screen.getByRole('button', { name: 'Ôn ngay 1 thẻ cần ôn' }));
	fireEvent.click(screen.getByRole('button', { name: 'Hoàn thành' }));
	expect(screen.getByText('99%')).toBeVisible();
});
