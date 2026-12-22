import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { COVER_ATMOSPHERE_STORAGE_KEY } from './cover/coverAtmosphere';
import IntroLanding from './IntroLanding';

const motion = vi.hoisted(() => ({ reduced: true }));
const session = vi.hoisted(() => ({ status: 'unauthenticated' }));

vi.mock('@/components/motion/MotionProvider', () => ({
	useMotionTier: () => ({
		tier: motion.reduced ? 'reduced' : 'full',
		reduced: motion.reduced,
		allowsAmbient: false,
		allowsReveal: !motion.reduced,
	}),
}));
// The real hook follows the address bar, which the notebook changes with `history.pushState`.
vi.mock('next/navigation', async () => {
	const { useSyncExternalStore } = await import('react');
	const listeners = new Set<() => void>();
	const pushState = window.history.pushState.bind(window.history);
	window.history.pushState = (...args) => {
		pushState(...args);
		listeners.forEach((listener) => listener());
	};
	const subscribe = (listener: () => void) => {
		listeners.add(listener);
		window.addEventListener('popstate', listener);
		return () => {
			listeners.delete(listener);
			window.removeEventListener('popstate', listener);
		};
	};
	return {
		usePathname: () => useSyncExternalStore(subscribe, () => window.location.pathname),
		useRouter: () => ({ push: vi.fn() }),
	};
});
vi.mock('next-auth/react', () => ({
	useSession: () => ({ data: null, status: session.status }),
}));

const COURSES = [{ slug: 'quan-tri', title: 'Quản trị học căn bản', lessonCount: 2 }];

const chapterShown = () => screen.getByTestId('intro-home').dataset.chapter;

describe('IntroLanding', () => {
	beforeEach(() => {
		motion.reduced = true;
		delete document.documentElement.dataset.coverAtmosphere;
		session.status = 'unauthenticated';
		window.localStorage.clear();
		window.history.replaceState({}, '', '/');
	});

	afterEach(() => {
		delete document.documentElement.dataset.coverAtmosphere;
		vi.restoreAllMocks();
	});

	it('writes the opening page of the notebook, with both doors', () => {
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

		// The drawing is a third way to Về tôi for a mouse, and says nothing twice to a screen reader.
		const figure = screen.getByTestId('cover-figure');
		expect(figure).toHaveAttribute('href', '/ve-toi');
		expect(figure).toHaveAttribute('aria-hidden', 'true');
	});

	it('has one light: a stored Night choice from other pages does not reach the book', () => {
		window.localStorage.setItem(COVER_ATMOSPHERE_STORAGE_KEY, 'night');
		window.history.replaceState({}, '', '/?mode=night');
		render(<IntroLanding />);

		expect(document.documentElement.dataset.coverAtmosphere).toBeUndefined();
		expect(screen.queryByRole('button', { name: /giao diện/i })).not.toBeInTheDocument();
	});

	it('turns to Về tôi from the drawing', async () => {
		render(<IntroLanding />);
		fireEvent.click(screen.getByTestId('cover-figure'));
		await waitFor(() => expect(chapterShown()).toBe('about'));
	});

	it('sends a signed-in learner out of the book to their own Học tập', () => {
		motion.reduced = false;
		session.status = 'authenticated';
		window.history.replaceState({}, '', '/ve-toi');
		render(<IntroLanding courses={COURSES} />);

		let leftToBrowser = false;
		window.addEventListener(
			'click',
			(event) => {
				leftToBrowser = !event.defaultPrevented;
				event.preventDefault();
			},
			{ once: true },
		);
		fireEvent.click(screen.getByRole('link', { name: /Học tập →/ }));
		expect(leftToBrowser).toBe(true);
		expect(chapterShown()).toBe('about');
		// Nor can the guest page be reached by pulling the paper.
		expect(screen.queryByTestId('cover-page-edge')).not.toBeInTheDocument();
	});

	it('opens a door inside the book: the address and title change, and Back returns', async () => {
		render(<IntroLanding courses={COURSES} />);
		// Reduced motion: no edges to pull, and the spread changes at once.
		expect(screen.queryByTestId('cover-page-edge')).not.toBeInTheDocument();

		fireEvent.click(screen.getByTestId('cover-door-about'));
		await waitFor(() => expect(chapterShown()).toBe('about'));
		expect(window.location.pathname).toBe('/ve-toi');
		expect(document.title).toContain('Về tôi');
		expect(screen.getByRole('heading', { level: 1, name: 'Về tôi' })).toHaveFocus();

		window.history.back();
		await waitFor(() => expect(chapterShown()).toBe('cover'));
		expect(document.title).toContain('Trở thành');
	});

	it('opens at the spread of its address and keeps the others out of reach', () => {
		window.history.replaceState({}, '', '/khoa-hoc');
		render(<IntroLanding courses={COURSES} />);

		expect(chapterShown()).toBe('learning');
		expect(document.querySelector("[data-spread='learning']")).not.toHaveAttribute('inert');
		expect(document.querySelector("[data-spread='cover']")).toHaveAttribute('inert');
		expect(screen.getByRole('link', { name: /Quản trị học căn bản/ })).toHaveAttribute(
			'href',
			'/khoa-hoc/quan-tri',
		);
	});

	it('still opens a door when the browser cannot draw the turning page', async () => {
		motion.reduced = false;
		vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
		render(<IntroLanding />);

		expect(screen.getByTestId('cover-page-edge')).toBeInTheDocument();
		fireEvent.click(screen.getByTestId('cover-door-learning'));
		await waitFor(() => expect(chapterShown()).toBe('learning'));
		expect(screen.getByTestId('cover-page-edge-left')).toBeInTheDocument();
	});

	it('leaves a modified click to the browser', () => {
		render(<IntroLanding />);
		window.addEventListener('click', (event) => event.preventDefault(), { once: true });
		fireEvent.click(screen.getByTestId('cover-door-about'), { metaKey: true });
		expect(chapterShown()).toBe('cover');
		expect(window.location.pathname).toBe('/');
	});

	it('opens the message sheet from the book, on the topic that was chosen', async () => {
		window.history.replaceState({}, '', '/ve-toi');
		render(<IntroLanding />);
		expect(document.querySelector('dialog[open]')).toBeNull();

		fireEvent.click(screen.getByTestId('about-topic-applied-ai'));
		expect(await screen.findByLabelText('Chủ đề')).toHaveValue('ai');
		expect(chapterShown()).toBe('about');
	});

	it.each([
		['/ve-toi?type=ai', 'ai'],
		['/ve-toi#contact-form', 'other'],
	])('opens the message sheet for the older link %s', async (link, topic) => {
		window.history.replaceState({}, '', link);
		render(<IntroLanding />);
		expect(await screen.findByLabelText('Chủ đề')).toHaveValue(topic);
	});
});
