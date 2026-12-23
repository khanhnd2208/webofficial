import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import RecallCoursePicker from './RecallCoursePicker';

describe('RecallCoursePicker', () => {
	it('offers one link per course to that course page, without listing decks', () => {
		render(
			<RecallCoursePicker
				courses={[
					{
						id: 'hrm',
						href: '/active-recall/hrm',
						courseName: 'Human Resource Management',
						deckCount: 10,
						cardCount: 320,
					},
					{
						id: 'itm',
						href: '/active-recall/itm',
						courseName: 'Quản trị học',
						deckCount: 9,
						cardCount: 200,
					},
				]}
			/>,
		);
		const list = screen.getByRole('list', { name: 'Chọn môn ôn tập' });
		const links = within(list).getAllByRole('link');
		expect(links.map((link) => link.getAttribute('href'))).toEqual([
			'/active-recall/hrm',
			'/active-recall/itm',
		]);
		expect(links[0]).toHaveTextContent('Human Resource Management');
		expect(links[0]).toHaveTextContent('10 bài · 320 thẻ');
		expect(links[1]).toHaveTextContent('Quản trị học');
	});

	it('says so when no course has a published deck', () => {
		render(<RecallCoursePicker courses={[]} />);
		expect(screen.getByText(/Hiện chưa có bộ thẻ nào đang mở/)).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Về trang Học tập' })).toHaveAttribute(
			'href',
			'/khoa-hoc',
		);
		expect(screen.queryByRole('list')).toBeNull();
	});
});
