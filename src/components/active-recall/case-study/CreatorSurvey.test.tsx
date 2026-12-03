import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CreatorSurvey } from './CreatorSurvey';

const KEY = 'case-study-creator-survey-v1';

describe('CreatorSurvey', () => {
	beforeEach(() => window.localStorage.clear());
	afterEach(() => window.localStorage.clear());

	it('shows on the first visit and the runaway answer never closes it', () => {
		render(<CreatorSurvey />);
		expect(screen.getByRole('dialog')).toBeInTheDocument();
		const no = screen.getByRole('button', { name: 'Không tuyệt vời' });
		fireEvent.pointerEnter(no);
		fireEvent.click(no);
		expect(no).toHaveAttribute('data-running', 'true');
		expect(screen.getByRole('dialog')).toBeInTheDocument();
		expect(window.localStorage.getItem(KEY)).toBeNull();
	});

	it('thanks the student on "Tuyệt vời" and remembers the answer', () => {
		render(<CreatorSurvey />);
		fireEvent.click(screen.getByRole('button', { name: 'Tuyệt vời' }));
		expect(screen.getByText('Bạn cũng là người tuyệt vời và chăm học!')).toBeInTheDocument();
		fireEvent.click(screen.getByRole('button', { name: 'Vào luyện tập' }));
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
		expect(window.localStorage.getItem(KEY)).toBe('1');
	});

	it('stays hidden once answered in this browser', () => {
		window.localStorage.setItem(KEY, '1');
		render(<CreatorSurvey />);
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});
});
