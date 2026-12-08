import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { CreatorSurvey, surveyStorageKey } from './CreatorSurvey';

const COURSE = '/active-recall/course-1/case-study';
const CLASS = '/lop/class-1/case-study';

describe('CreatorSurvey', () => {
	beforeEach(() => window.localStorage.clear());
	afterEach(() => window.localStorage.clear());

	it('shows on the first visit and the runaway answer stays inside the dialog', () => {
		render(<CreatorSurvey scope={COURSE} />);
		const dialog = screen.getByRole('dialog');
		const no = screen.getByRole('button', { name: 'Không tuyệt vời' });
		fireEvent.pointerEnter(no);
		fireEvent.click(no);
		expect(no).toHaveAttribute('data-running', 'true');
		expect(dialog).toContainElement(no);
		expect(screen.getByRole('dialog')).toBeInTheDocument();
		expect(window.localStorage.getItem(surveyStorageKey(COURSE))).toBeNull();
	});

	it('thanks the student on "Tuyệt vời" and remembers the answer for this link', () => {
		render(<CreatorSurvey scope={COURSE} />);
		fireEvent.click(screen.getByRole('button', { name: 'Tuyệt vời' }));
		expect(screen.getByText('Bạn cũng là người tuyệt vời và chăm học!')).toBeInTheDocument();
		fireEvent.click(screen.getByRole('button', { name: 'Vào luyện tập' }));
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
		expect(window.localStorage.getItem(surveyStorageKey(COURSE))).toBe('1');
	});

	it('stays hidden once answered through the same link', () => {
		window.localStorage.setItem(surveyStorageKey(COURSE), '1');
		render(<CreatorSurvey scope={COURSE} />);
		expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
	});

	it('still shows on the class link after answering on the course link', () => {
		window.localStorage.setItem(surveyStorageKey(COURSE), '1');
		render(<CreatorSurvey scope={CLASS} />);
		expect(screen.getByRole('dialog')).toBeInTheDocument();
	});
});
