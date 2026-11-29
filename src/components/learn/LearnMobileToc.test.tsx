import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import LearnMobileToc from './LearnMobileToc';

const headings = [
	{ id: 'muc-1', text: 'Khái niệm cốt lõi', level: 2 as const },
	{ id: 'muc-2', text: 'Bốn chức năng quản trị', level: 2 as const },
	{ id: 'muc-2-1', text: 'Hoạch định', level: 3 as const },
];

describe('LearnMobileToc', () => {
	it('omits the box when there are fewer than three headings', () => {
		const { container } = render(<LearnMobileToc headings={headings.slice(0, 2)} />);
		expect(container.firstChild).toBeNull();
	});

	it('shows the heading count and collapses after selecting a heading', () => {
		const { container } = render(<LearnMobileToc headings={headings} />);
		const details = container.querySelector('details') as HTMLDetailsElement;
		expect(details).not.toBeNull();
		expect(screen.getByText('Trong mục này')).toBeInTheDocument();
		expect(screen.getByText('(3)')).toBeInTheDocument();

		details.open = true;
		const target = screen.getByRole('link', { name: 'Hoạch định' });
		expect(target).toHaveAttribute('href', '#muc-2-1');
		fireEvent.click(target);
		expect(details.open).toBe(false);
	});
});
