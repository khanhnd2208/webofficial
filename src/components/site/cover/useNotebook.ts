'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { flushSync } from 'react-dom';

import { CHAPTER_HREF, type Chapter } from './notebookAddress';
import {
	adjacentPage,
	isSinglePage,
	LiftedPage,
	Press,
	sheetBetween,
	type Place,
} from './pageTurn';

/** On a device too slow for the turn, the visitor still gets to the page by now. */
const PATIENCE_MS = 3200;
/** A press on the edge that stays this short and this still is a click: it asks for the page. */
const CLICK_MS = 500;
const CLICK_PX = 6;
/** Quicker than the paper, or where none can be drawn, a pull this far inward asks for it too. */
const PULL_PX = 80;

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
		async (event: PointerEvent<HTMLElement>) => {
			if (event.button !== 0 || busyRef.current || !turnsRef.current) return;
			const touch = event.pointerType === 'touch';
			// Touch browsers may target a nearby text link even with a finger on the margin.
			// Keep taps native, but decide where the pull started from the actual coordinates.
			const findEdge = (side: string) => {
				const grip = event.currentTarget.querySelector<HTMLElement>('.notebook-grip-' + side);
				if (!grip) return false;
				if (event.target === grip) return true;
				if (!touch) return false;
				const rect = grip.getBoundingClientRect();
				return (
					rect.width > 0 &&
					event.clientY >= rect.top &&
					event.clientY <= rect.bottom &&
					Math.abs(event.clientX - (rect.left + rect.width / 2)) <= Math.max(22, rect.width / 2)
				);
			};
			const edge = findEdge('right') ? 1 : findEdge('left') ? -1 : null;
			if (!edge) return;
			const current = placeRef.current;
			const single = isSinglePage();
			const to = adjacentPage(current, edge, single);
			if (!to) return;
			const { clientX: startX, clientY: startY, pointerId, timeStamp: pressedAt } = event;
			const scene = sceneRef.current;
			busyRef.current = true;
			if (!touch) event.preventDefault();
			let x = startX;
			let held = true;
			let still = true;
			let startPull!: (pull: boolean) => void;
			const intent = new Promise<boolean>((resolve) => {
				startPull = resolve;
			});
			// A resting finger or vertical scroll must never lift paper or roll the pencil.
			const move = (e: globalThis.PointerEvent) => {
				if (e.pointerId !== pointerId) return;
				x = e.clientX;
				const dx = (startX - x) * edge;
				if (Math.abs(dx) >= CLICK_PX) still = false;
				if (dx > 10 && dx > Math.abs(e.clientY - startY)) startPull(true);
				pageRef.current?.follow(x);
			};
			const asked = new Promise<boolean>((resolve) => {
				const drop = (e: globalThis.PointerEvent) => {
					if (e.pointerId !== pointerId) return;
					held = false;
					window.removeEventListener('pointermove', move);
					window.removeEventListener('pointerup', drop);
					window.removeEventListener('pointercancel', drop);
					if (scene) delete scene.dataset.held;
					const letGo = e.type === 'pointerup';
					const click = !touch && letGo && still && e.timeStamp - pressedAt < CLICK_MS;
					const pulled =
						letGo &&
						(startX - x) * edge >= PULL_PX &&
						(!touch || Math.abs(e.clientY - startY) < Math.abs(startX - x));
					startPull(pulled);
					if (click) pageRef.current?.carryOver();
					else pageRef.current?.release(touch || single || !letGo ? pulled : undefined);
					resolve(click || pulled);
				};
				window.addEventListener('pointerup', drop);
				window.addEventListener('pointercancel', drop);
			});
			window.addEventListener('pointermove', move);
			const grab = !touch || (await intent);
			if (scene && held && grab) scene.dataset.held = '';
			const page = grab ? await lift(to) : null;
			let over: boolean;
			if (page && held) {
				const resting = page.hold(startY);
				page.follow(x);
				over = await resting;
			} else {
				over = await asked;
				if (page && over) over = await page.turn();
			}
			if (goneRef.current) return;
			if (over) {
				wantedRef.current = to;
				settle(to);
				if (to.chapter !== current.chapter)
					window.history.pushState(null, '', CHAPTER_HREF[to.chapter]);
				if (window.scrollY > 0) window.scrollTo({ top: 0, behavior: 'instant' });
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
