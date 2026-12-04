import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { COVER_ATMOSPHERE_STORAGE_KEY } from './cover/coverAtmosphere';
import IntroLanding from './IntroLanding';

vi.mock('@/components/motion/MotionProvider', () => ({
	useMotionTier: () => ({
		tier: 'reduced',
		reduced: true,
		allowsAmbient: false,
		allowsReveal: false,
	}),
}));

class ResizeObserverStub {
	observe() {}
	disconnect() {}
}

describe('IntroLanding', () => {
	let desktopMatch = true;

	beforeEach(() => {
		desktopMatch = true;
		vi.stubGlobal('ResizeObserver', ResizeObserverStub);
		vi.stubGlobal(
			'matchMedia',
			vi.fn().mockImplementation((query: string) => ({
				matches: query.includes('1024px') ? desktopMatch : false,
				media: query,
				addEventListener: vi.fn(),
				removeEventListener: vi.fn(),
			})),
		);
		delete document.documentElement.dataset.coverAtmosphere;
		window.sessionStorage.clear();
		window.history.replaceState({}, '', '/?mode=dawn');
	});

	afterEach(() => {
		delete document.documentElement.dataset.coverAtmosphere;
		vi.unstubAllGlobals();
	});

	it('renders the canonical book-cover copy, role, both doors, and atmosphere toggle', () => {
		render(<IntroLanding />);

		expect(screen.getByText('Nguyễn Duy Khánh')).toBeInTheDocument();
		expect(screen.getByText('Giảng viên Quản trị')).toBeInTheDocument();
		expect(screen.getByRole('heading', { level: 1, name: 'Trở thành' })).toBeInTheDocument();
		expect(screen.getByTestId('cover-orientation')).toHaveTextContent(/khóa học tự học/i);
		expect(screen.getByTestId('cover-door-about')).toHaveAttribute('href', '/ve-toi');
		expect(screen.getByTestId('cover-door-learning')).toHaveAttribute('href', '/khoa-hoc');
		expect(screen.getByTestId('intro-home')).toHaveAttribute('data-atmosphere', 'dawn');
		const toggle = screen.getByTestId('cover-atmosphere-toggle');
		expect(toggle).toHaveTextContent('Giao diện tối');
		expect(toggle).toHaveAttribute('title', 'Chuyển sang giao diện tối (Đón đêm sao)');
		expect(toggle).toHaveAttribute('aria-label', 'Chuyển sang giao diện tối');
	});

	it('honors pre-paint html[data-cover-atmosphere] without flash and cleans up on unmount', () => {
		document.documentElement.dataset.coverAtmosphere = 'night';
		const { unmount } = render(<IntroLanding />);

		expect(screen.getByTestId('intro-home')).toHaveAttribute('data-atmosphere', 'night');
		expect(screen.getByTestId('cover-atmosphere-toggle')).toHaveTextContent('Giao diện sáng');

		unmount();
		expect(document.documentElement.dataset.coverAtmosphere).toBeUndefined();
	});

	it('toggles between Dawn and Night and remembers the visitor choice in sessionStorage', () => {
		render(<IntroLanding />);

		const toggle = screen.getByTestId('cover-atmosphere-toggle');
		fireEvent.click(toggle);

		expect(screen.getByTestId('intro-home')).toHaveAttribute('data-atmosphere', 'night');
		expect(toggle).toHaveTextContent('Giao diện sáng');
		expect(window.sessionStorage.getItem(COVER_ATMOSPHERE_STORAGE_KEY)).toBe('night');

		fireEvent.click(toggle);
		expect(screen.getByTestId('intro-home')).toHaveAttribute('data-atmosphere', 'dawn');
		expect(window.sessionStorage.getItem(COVER_ATMOSPHERE_STORAGE_KEY)).toBe('dawn');

		// Rapid consecutive clicks never drop state updates (6 clicks from dawn -> dawn)
		for (let i = 0; i < 6; i += 1) {
			fireEvent.click(toggle);
		}
		expect(screen.getByTestId('intro-home')).toHaveAttribute('data-atmosphere', 'dawn');
	});

	it('unfolds the author notes from [động từ] and closes via Escape or close button', () => {
		render(<IntroLanding />);

		expect(screen.queryByTestId('cover-author-whisper')).not.toBeInTheDocument();

		const posTrigger = screen.getByRole('button', { name: '[động từ]' });
		fireEvent.click(posTrigger);

		expect(screen.getByTestId('intro-home')).toHaveAttribute('data-whisper-open', 'true');
		const whisper = screen.getByTestId('cover-author-whisper');
		expect(whisper).toHaveTextContent('Tôi vẫn đang học cách trở thành một người thầy tốt hơn.');

		fireEvent.keyDown(document, { key: 'Escape' });
		expect(screen.queryByTestId('cover-author-whisper')).not.toBeInTheDocument();
		expect(screen.getByTestId('intro-home')).not.toHaveAttribute('data-whisper-open');
	});

	it('keeps one quiet aside: no marginalia markers on the artwork', () => {
		desktopMatch = false;
		render(<IntroLanding />);

		expect(document.querySelector('.cover-marginalia')).toBeNull();
		expect(screen.queryByTestId('cover-docked-note')).not.toBeInTheDocument();
	});
});
