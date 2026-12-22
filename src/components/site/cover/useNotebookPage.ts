'use client';

import { useCallback, useEffect, useRef, useState, type PointerEvent, type RefObject } from 'react';
import { flushSync } from 'react-dom';

import type { PrimaryNavItem } from '@/config/navigation';

import { LiftedPage, Press } from './pageTurn';

type ChapterId = PrimaryNavItem['id'];

/** On a device too slow for the turn, the visitor still gets to the page by now. */
const PATIENCE_MS = 3200;

/** Turns the cover's page: by itself when a door is opened, or in the visitor's hand. */
export function useNotebookPage(
	sceneRef: RefObject<HTMLElement | null>,
	enabled: boolean,
	onOpen: (id: ChapterId) => void,
) {
	const [chapter, setChapter] = useState<ChapterId | null>(null);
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
		if (!enabled) return;
		const timer = window.setTimeout(() => {
			if (sceneRef.current) pressRef.current ??= Press.open(sceneRef.current);
		}, 1200);
		return () => window.clearTimeout(timer);
	}, [enabled, sceneRef]);

	const lift = useCallback(
		async (id: ChapterId) => {
			flushSync(() => setChapter(id));
			const scene = sceneRef.current;
			const next = scene?.querySelector<HTMLElement>('.notebook-chapter');
			if (scene) pressRef.current ??= Press.open(scene);
			const press = pressRef.current;
			const page = scene && next && press ? await LiftedPage.from(scene, next, press) : null;
			if (goneRef.current) {
				page?.remove();
				return null;
			}
			pageRef.current = page;
			return page;
		},
		[sceneRef],
	);

	/** Turns the page, then opens the chapter. Without WebGL it opens at once. */
	const turnTo = useCallback(
		async (id: ChapterId) => {
			if (busyRef.current) return;
			busyRef.current = true;
			let timer = 0;
			const patience = new Promise<void>((resolve) => {
				timer = window.setTimeout(resolve, PATIENCE_MS);
			});
			await Promise.race([lift(id).then((page) => page?.turn()), patience]);
			window.clearTimeout(timer);
			if (!goneRef.current) onOpen(id);
		},
		[lift, onOpen],
	);

	const onGrab = useCallback(
		async (event: PointerEvent<HTMLElement>) => {
			if (event.button !== 0 || event.pointerType === 'touch' || busyRef.current) return;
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

			const page = await lift('about');
			// A click on the edge, or a hand quicker than the paper: turn it the usual way.
			const quick = !held && Math.abs(x - startX) < 6;
			let side: 'left' | 'right' = 'right';
			if (page && held) {
				const resting = page.hold(startY);
				page.follow(x);
				side = await resting;
			} else if (page && quick) side = await page.turn();
			if (goneRef.current) return;
			if (side === 'left') {
				onOpen('about');
				return;
			}
			page?.remove();
			pageRef.current = null;
			setChapter(null);
			busyRef.current = false;
		},
		[lift, onOpen, sceneRef],
	);

	return { chapter, turnTo, onGrab };
}
