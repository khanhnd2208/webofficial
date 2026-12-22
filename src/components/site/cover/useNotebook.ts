'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { flushSync } from 'react-dom';

import { CHAPTER_HREF, CHAPTERS, type Chapter } from './notebookAddress';
import { LiftedPage, Press, sheetBetween, type Place } from './pageTurn';

/** On a device too slow for the turn, the visitor still gets to the page by now. */
const PATIENCE_MS = 3200;

const same = (a: Place, b: Place) => a.chapter === b.chapter && a.leaf === b.leaf;

/**
 * Keeps the notebook open at the address: whatever changes it (a line in the contents, the site
 * header, the Back button, a page pulled by hand), the paper turns to that spread and nothing else
 * loads. Without `turns` (reduced motion) or WebGL the spread simply changes.
 *
 * `leaf` is which page of the spread shows where only one fits (see `notebook.css`).
 */
export function useNotebook(
	sceneRef: RefObject<HTMLElement | null>,
	address: Chapter | null,
	turns: boolean,
) {
	const [{ place, read }, setState] = useState<{ place: Place; read: Chapter[] }>(() => ({
		place: { chapter: address ?? 'cover', leaf: 0 },
		read: [],
	}));
	const placeRef = useRef(place);
	const wantedRef = useRef(place);
	const turnsRef = useRef(turns);
	const busyRef = useRef(false);
	const pageRef = useRef<LiftedPage | null>(null);
	const pressRef = useRef<Press | null>(null);
	const goneRef = useRef(false);

	useEffect(() => {
		goneRef.current = false;
		return () => {
			goneRef.current = true;
			pageRef.current?.remove();
			pageRef.current = null;
			pressRef.current?.close();
			pressRef.current = null;
		};
	}, []);

	// Set the kit up once the words have been written and the visitor is reading.
	useEffect(() => {
		turnsRef.current = turns;
		if (!turns) return;
		const timer = window.setTimeout(() => {
			if (sceneRef.current) pressRef.current ??= Press.open(sceneRef.current);
		}, 1200);
		return () => window.clearTimeout(timer);
	}, [turns, sceneRef]);

	const lift = useCallback(
		async (to: Place) => {
			const scene = sceneRef.current;
			const sheet = scene && sheetBetween(scene, placeRef.current, to);
			if (!scene || !sheet) return null;
			pressRef.current ??= Press.open(scene);
			const page = pressRef.current && (await LiftedPage.from(scene, sheet, pressRef.current));
			if (goneRef.current || !turnsRef.current) {
				page?.remove();
				return null;
			}
			pageRef.current = page;
			return page;
		},
		[sceneRef],
	);

	/** The paper lies still: the real page takes over from the drawn one, in the same frame. */
	const settle = useCallback(
		(to: Place) => {
			const from = placeRef.current;
			placeRef.current = to;
			flushSync(() =>
				setState(({ read: before }) => ({
					place: to,
					read:
						from.chapter === to.chapter || before.includes(from.chapter)
							? before
							: [...before, from.chapter],
				})),
			);
			pageRef.current?.remove();
			pageRef.current = null;
			// The next words to read, for keyboards and screen readers.
			sceneRef.current
				?.querySelector<HTMLElement>(`[data-spread='${to.chapter}'] [data-title='${to.leaf}']`)
				?.focus({ preventScroll: true });
		},
		[sceneRef],
	);

	const follow = useCallback(async () => {
		if (busyRef.current) return;
		busyRef.current = true;
		while (!same(placeRef.current, wantedRef.current)) {
			const to = wantedRef.current;
			if (window.scrollY > 0)
				window.scrollTo({ top: 0, behavior: turnsRef.current ? 'smooth' : 'instant' });
			let timer = 0;
			const patience = new Promise<void>((resolve) => {
				timer = window.setTimeout(() => {
					// Not a device for this: from now on the pages simply change.
					turnsRef.current = false;
					resolve();
				}, PATIENCE_MS);
			});
			const turned = turnsRef.current ? lift(to).then((page) => page?.turn()) : Promise.resolve();
			await Promise.race([turned, patience]);
			window.clearTimeout(timer);
			if (goneRef.current) return;
			settle(to);
		}
		busyRef.current = false;
	}, [lift, settle]);

	useEffect(() => {
		if (!address || wantedRef.current.chapter === address) return;
		wantedRef.current = { chapter: address, leaf: 0 };
		void follow();
	}, [address, follow]);

	/** Over to the other page of the same spread, where only one shows at a time. */
	const turnLeaf = useCallback(
		(leaf: Place['leaf']) => {
			wantedRef.current = { chapter: wantedRef.current.chapter, leaf };
			void follow();
		},
		[follow],
	);

	/** Takes the outer edge of a page: 1 is the right-hand page, -1 the left-hand one. */
	const onGrab = useCallback(
		async (event: PointerEvent<HTMLElement>, edge: 1 | -1) => {
			const chapter = CHAPTERS[CHAPTERS.indexOf(placeRef.current.chapter) + edge];
			if (event.button !== 0 || event.pointerType === 'touch' || busyRef.current || !chapter)
				return;
			busyRef.current = true;
			event.preventDefault();
			const { clientX: startX, clientY: startY } = event;
			let x = startX;
			let held = true;
			const scene = sceneRef.current;
			const move = (e: globalThis.PointerEvent) => {
				x = e.clientX;
				pageRef.current?.follow(x);
			};
			const drop = () => {
				held = false;
				window.removeEventListener('pointermove', move);
				window.removeEventListener('pointerup', drop);
				window.removeEventListener('pointercancel', drop);
				if (scene) delete scene.dataset.held;
				pageRef.current?.release();
			};
			window.addEventListener('pointermove', move);
			window.addEventListener('pointerup', drop);
			window.addEventListener('pointercancel', drop);
			if (scene) scene.dataset.held = '';

			const to: Place = { chapter, leaf: 0 };
			const page = await lift(to);
			// A click on the edge, or a hand quicker than the paper: turn it the usual way.
			const quick = !held && Math.abs(x - startX) < 6;
			let over = false;
			if (page && held) {
				const resting = page.hold(startY);
				page.follow(x);
				over = await resting;
			} else if (quick) over = page ? await page.turn() : true;
			if (goneRef.current) return;
			if (over) {
				wantedRef.current = to;
				settle(to);
				window.history.pushState(null, '', CHAPTER_HREF[chapter]);
			} else {
				page?.remove();
				pageRef.current = null;
			}
			busyRef.current = false;
			void follow();
		},
		[follow, lift, sceneRef, settle],
	);

	return { place, read, turnLeaf, onGrab };
}
