import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { COVER_ATMOSPHERE_STORAGE_KEY } from './cover/coverAtmosphere';
import IntroLanding from './IntroLanding';

const motion = vi.hoisted(() => ({ reduced: true }));
const push = vi.hoisted(() => vi.fn());

vi.mock('@/components/motion/MotionProvider', () => ({
	useMotionTier: () => ({
		tier: motion.reduced ? 'reduced' : 'full',
		reduced: motion.reduced,
		allowsAmbient: false,
		allowsReveal: !motion.reduced,
	}),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

describe('IntroLanding', () => {
	beforeEach(() => {
		motion.reduced = true;
		push.mockClear();
		delete document.documentElement.dataset.coverAtmosphere;
		window.sessionStorage.clear();
		window.history.replaceState({}, '', '/?mode=dawn');
	});

	afterEach(() => {
		delete document.documentElement.dataset.coverAtmosphere;
		vi.restoreAllMocks();
	});

	it('writes the opening page of the notebook, with both doors and the light switch', () => {
		render(<IntroLanding />);

		expect(screen.getByText('Nguyễn Duy Khánh')).toBeInTheDocument();
		expect(screen.getByText('Giảng viên Quản trị')).toBeInTheDocument();
		expect(screen.getByRole('heading', { level: 1, name: 'Trở thành' })).toBeInTheDocument();
		expect(screen.getByText('[động từ]')).toBeInTheDocument();
		// The handwriting is drawn, so its words must also be there as text.
		expect(screen.getByText('Chưa xong.')).toBeInTheDocument();
		expect(screen.getByText('Và có lẽ, đó mới là điều hay.')).toBeInTheDocument();
		expect(screen.getByRole('img', { name: /Hình vẽ Khánh đeo ba lô/ })).toBeInTheDocument();

		const contents = screen.getByRole('navigation', { name: 'Mục lục' });
		expect(contents.querySelectorAll('a')).toHaveLength(2);
		expect(screen.getByTestId('cover-door-about')).toHaveAttribute('href', '/ve-toi');
		expect(screen.getByTestId('cover-door-learning')).toHaveAttribute('href', '/khoa-hoc');
		expect(screen.getByTestId('cover-door-learning')).toHaveTextContent(/khóa học tự học/i);

		expect(screen.getByTestId('intro-home')).toHaveAttribute('data-atmosphere', 'dawn');
		const toggle = screen.getByTestId('cover-atmosphere-toggle');
		expect(toggle).toHaveTextContent('Giao diện tối');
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

	it('leaves the doors as plain links and hides the page edge with reduced motion', () => {
		render(<IntroLanding />);

		expect(screen.queryByTestId('cover-page-edge')).not.toBeInTheDocument();
		const door = screen.getByTestId('cover-door-about');
		// Let the click through to the link, then stop jsdom from trying to navigate.
		let handledByCover = true;
		const stop = (event: MouseEvent) => {
			handledByCover = event.defaultPrevented;
			event.preventDefault();
		};
		window.addEventListener('click', stop, { once: true });
		door.removeAttribute('href');
		fireEvent.click(door);
		expect(handledByCover).toBe(false);
		expect(document.querySelector('.notebook-chapter')).toBeNull();
	});

	it('still opens a door when the browser cannot draw the turning page', async () => {
		motion.reduced = false;
		vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
		render(<IntroLanding />);

		expect(screen.getByTestId('cover-page-edge')).toBeInTheDocument();
		fireEvent.click(screen.getByTestId('cover-door-learning'));
		await waitFor(() => expect(push).toHaveBeenCalledWith('/khoa-hoc'));
		expect(push).toHaveBeenCalledTimes(1);
	});

	it('leaves a modified click to the browser', () => {
		motion.reduced = false;
		render(<IntroLanding />);

		const door = screen.getByTestId('cover-door-about');
		window.addEventListener('click', (event) => event.preventDefault(), { once: true });
		fireEvent.click(door, { metaKey: true });
		expect(document.querySelector('.notebook-chapter')).toBeNull();
		expect(push).not.toHaveBeenCalled();
	});
});
