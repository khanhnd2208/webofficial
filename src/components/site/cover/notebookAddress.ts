import type { MouseEvent } from 'react';

import type { PrimaryNavItem } from '@/config/navigation';
import { routes } from '@/config/routes';

/** The spreads of the notebook, front to back. */
export type Chapter = 'cover' | PrimaryNavItem['id'];

export const CHAPTERS: readonly Chapter[] = ['cover', 'about', 'learning'];

/** Each spread has its own address, so it can be shared, reloaded and reached with Back. */
export const CHAPTER_HREF: Record<Chapter, string> = {
	cover: routes.home,
	about: routes.contact,
	learning: routes.learnCourses,
};

/** Which spread an address opens the notebook at; null for every other page. */
export function chapterAt(pathname: string): Chapter | null {
	return CHAPTERS.find((chapter) => CHAPTER_HREF[chapter] === pathname) ?? null;
}

/** Printed page number of a spread's left-hand (0) or right-hand (1) page. */
export function pageNumber(chapter: Chapter, leaf: 0 | 1): number {
	return CHAPTERS.indexOf(chapter) * 2 + leaf;
}

export const isPlainClick = (event: MouseEvent) =>
	event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/**
 * For any link to one of the notebook's addresses. While the notebook is on screen only the
 * address changes and the notebook turns to it (see `useNotebook`); anywhere else, and for a click
 * that asks for a new tab, the link works as usual.
 */
export function followInNotebook(event: MouseEvent<HTMLAnchorElement>) {
	const { origin, pathname, search, hash } = new URL(event.currentTarget.href);
	if (origin !== window.location.origin || !chapterAt(pathname) || !isPlainClick(event)) return;
	const book = document.querySelector<HTMLElement>('[data-testid="intro-home"]');
	// Until the book is ready, nothing listens for a new address: let the link load its page.
	if (!book?.dataset.ready) return;
	// Signed in, Học tập is the learner's own course list: a page, not a spread.
	if (book.dataset.learner && pathname === CHAPTER_HREF.learning) return;
	event.preventDefault();
	if (pathname !== window.location.pathname)
		window.history.pushState(null, '', `${pathname}${search}${hash}`);
}
