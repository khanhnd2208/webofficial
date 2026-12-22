import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { LearningExperienceMark } from './LearningExperienceMark';

describe('LearningExperienceMark', () => {
	it('uses a quiet mark for Teach you a lesson in attendance', () => {
		const { container } = render(<LearningExperienceMark choice="CHALLENGE" appearance="quiet" />);

		const mark = screen.getByLabelText('Teach you a lesson');
		expect(mark).toHaveAttribute('data-appearance', 'quiet');
		expect(container.querySelector('.lx-mark-quiet-icon')).toBeInTheDocument();
		expect(container.querySelector('.lx-mark-label')).not.toBeInTheDocument();
	});

	it('uses a quiet mark for Prince / Princess treatment in attendance', () => {
		render(<LearningExperienceMark choice="SUPPORT" appearance="quiet" size="sm" />);

		expect(screen.getByLabelText('Prince / Princess treatment')).toHaveAttribute('data-size', 'sm');
	});

	it('keeps the descriptive badge in roster contexts', () => {
		const { container } = render(<LearningExperienceMark choice="CHALLENGE" />);

		expect(screen.getByLabelText('Teach you a lesson')).toHaveTextContent('TYAL');
		expect(container.querySelector('[data-icon="bolt"]')).toBeInTheDocument();
	});
});
