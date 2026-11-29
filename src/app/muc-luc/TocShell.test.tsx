import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { COVER_ATMOSPHERE_STORAGE_KEY } from '@/components/site/cover/coverAtmosphere';
import { routes } from '@/config/routes';

import TocDoors from './TocDoors';
import TocShell from './TocShell';

// Next's bundler gives static images a blur preview; Vitest only sees a path, so supply one.
vi.mock('../../../public/brand/toc-journey.webp', () => ({
	default: { src: '/brand/toc-journey.webp', width: 2400, height: 1000, blurDataURL: 'data:,' },
}));
vi.mock('../../../public/brand/toc-journey-night.webp', () => ({
	default: {
		src: '/brand/toc-journey-night.webp',
		width: 2400,
		height: 1000,
		blurDataURL: 'data:,',
	},
}));

vi.mock('@/components/motion/MotionProvider', () => ({
	useMotionTier: () => ({
		tier: 'reduced',
		reduced: true,
		allowsAmbient: false,
		allowsReveal: false,
	}),
}));

describe('TocShell', () => {
	beforeEach(() => {
		delete document.documentElement.dataset.coverAtmosphere;
		window.sessionStorage.clear();
		window.history.replaceState({}, '', '/muc-luc?mode=dawn');
	});

	afterEach(() => {
		delete document.documentElement.dataset.coverAtmosphere;
	});

	it('renders the editorial index header, cover return link, and synced atmosphere toggle', () => {
		render(
			<TocShell>
				<TocDoors />
			</TocShell>,
		);

		expect(screen.getByTestId('gate-home')).toHaveAttribute('data-atmosphere', 'dawn');
		expect(
			screen.getByRole('heading', { level: 1, name: 'Bạn muốn ghé đâu?' }),
		).toBeInTheDocument();
		expect(screen.getByTestId('toc-back-cover')).toHaveAttribute('href', routes.home);
		const toggle = screen.getByTestId('toc-atmosphere-toggle');
		expect(toggle).toHaveTextContent('Đón đêm sao');
		expect(toggle).toHaveAttribute('title', 'Chuyển sang giao diện tối (Đón đêm sao)');
		expect(toggle).toHaveAttribute('aria-label', 'Đón đêm sao — Chuyển sang giao diện tối');
	});

	it('inherits Night atmosphere from the homepage session and toggles cleanly', () => {
		document.documentElement.dataset.coverAtmosphere = 'night';
		const { unmount } = render(
			<TocShell>
				<TocDoors />
			</TocShell>,
		);

		expect(screen.getByTestId('gate-home')).toHaveAttribute('data-atmosphere', 'night');
		const toggle = screen.getByTestId('toc-atmosphere-toggle');
		expect(toggle).toHaveTextContent('Đón nắng sớm');

		fireEvent.click(toggle);
		expect(screen.getByTestId('gate-home')).toHaveAttribute('data-atmosphere', 'dawn');
		expect(window.sessionStorage.getItem(COVER_ATMOSPHERE_STORAGE_KEY)).toBe('dawn');

		for (let i = 0; i < 6; i += 1) {
			fireEvent.click(toggle);
		}
		expect(screen.getByTestId('gate-home')).toHaveAttribute('data-atmosphere', 'dawn');

		unmount();
		expect(document.documentElement.dataset.coverAtmosphere).toBeUndefined();
	});
});
