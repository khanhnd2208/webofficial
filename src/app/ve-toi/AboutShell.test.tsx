import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { COVER_ATMOSPHERE_STORAGE_KEY } from '@/components/site/cover/coverAtmosphere';

import AboutPortraitPlate from './AboutPortraitPlate';
import AboutShell from './AboutShell';
import CopyEmailButton from './CopyEmailButton';

vi.mock('@/components/motion/MotionProvider', () => ({
	useMotionTier: () => ({
		tier: 'reduced',
		reduced: true,
		allowsAmbient: false,
		allowsReveal: false,
	}),
}));

describe('AboutShell and portrait plate', () => {
	beforeEach(() => {
		delete document.documentElement.dataset.coverAtmosphere;
		window.sessionStorage.clear();
		window.history.replaceState({}, '', '/ve-toi?mode=dawn');
	});

	afterEach(() => {
		delete document.documentElement.dataset.coverAtmosphere;
		vi.restoreAllMocks();
	});

	it('renders the chapter colophon and syncs Dawn/Night toggles across footer and portrait', () => {
		render(
			<AboutShell>
				<AboutPortraitPlate />
			</AboutShell>,
		);

		const page = screen.getByTestId('about-page');
		expect(page).toHaveAttribute('data-atmosphere', 'dawn');
		const toggle = screen.getByTestId('about-atmosphere-toggle');
		expect(toggle).toHaveTextContent('Giao diện tối');
		expect(toggle).toHaveAttribute('title', 'Chuyển sang giao diện tối (Đón đêm sao)');
		expect(screen.getByTestId('about-portrait-atmosphere')).toHaveAttribute(
			'title',
			'Chuyển sang giao diện tối (Đón đêm sao)',
		);
		expect(screen.getByText('Chân dung minh họa')).toBeInTheDocument();

		fireEvent.click(screen.getByTestId('about-portrait-atmosphere'));
		expect(page).toHaveAttribute('data-atmosphere', 'night');
		expect(screen.getByTestId('about-atmosphere-toggle')).toHaveTextContent('Giao diện sáng');
		expect(window.sessionStorage.getItem(COVER_ATMOSPHERE_STORAGE_KEY)).toBe('night');

		fireEvent.click(screen.getByTestId('about-atmosphere-toggle'));
		expect(page).toHaveAttribute('data-atmosphere', 'dawn');
		expect(window.sessionStorage.getItem(COVER_ATMOSPHERE_STORAGE_KEY)).toBe('dawn');
	});

	it('inherits Night atmosphere from the homepage/Mục lục session and cleans up on unmount', () => {
		document.documentElement.dataset.coverAtmosphere = 'night';
		const { unmount } = render(
			<AboutShell>
				<p>Nội dung</p>
			</AboutShell>,
		);

		expect(screen.getByTestId('about-page')).toHaveAttribute('data-atmosphere', 'night');
		expect(screen.getByTestId('about-atmosphere-toggle')).toHaveTextContent('Giao diện sáng');

		unmount();
		expect(document.documentElement.dataset.coverAtmosphere).toBeUndefined();
	});
});

describe('CopyEmailButton', () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it('copies the email address and announces confirmation', async () => {
		const writeText = vi.fn().mockResolvedValue(undefined);
		Object.defineProperty(navigator, 'clipboard', {
			value: { writeText },
			configurable: true,
		});

		render(<CopyEmailButton email="khanhnd2208@gmail.com" />);

		const button = screen.getByTestId('copy-email-button');
		expect(button).toHaveTextContent('Sao chép địa chỉ');

		fireEvent.click(button);

		await waitFor(() => expect(writeText).toHaveBeenCalledWith('khanhnd2208@gmail.com'));
		expect(button).toHaveTextContent('Đã sao chép');
		expect(button).toHaveAttribute('data-copied', 'true');
	});
});
