'use client';

import { useCallback, useEffect, useState, type RefObject } from 'react';

const SCROLL_EDGE_PX = 4;

export type ScrollOverflowState = {
	top: boolean;
	bottom: boolean;
};

/**
 * Tracks whether a scrollable reading pane has hidden content above or below
 * the current scroll window, so the UI can show soft edge fades instead of
 * slicing lines off abruptly.
 */
export function useScrollOverflow(ref: RefObject<HTMLElement | null>, contentKey: string) {
	const [edges, setEdges] = useState<ScrollOverflowState>({ top: false, bottom: false });

	const sync = useCallback(() => {
		const node = ref.current;
		if (!node) {
			setEdges((prev) => (prev.top || prev.bottom ? { top: false, bottom: false } : prev));
			return;
		}
		const maxScroll = node.scrollHeight - node.clientHeight;
		if (maxScroll <= SCROLL_EDGE_PX) {
			setEdges((prev) => (prev.top || prev.bottom ? { top: false, bottom: false } : prev));
			return;
		}
		const top = node.scrollTop > SCROLL_EDGE_PX;
		const bottom = maxScroll - node.scrollTop > SCROLL_EDGE_PX;
		setEdges((prev) => (prev.top === top && prev.bottom === bottom ? prev : { top, bottom }));
	}, [ref]);

	useEffect(() => {
		const node = ref.current;
		if (!node) return;
		const frame = window.requestAnimationFrame(sync);
		node.addEventListener('scroll', sync, { passive: true });
		window.addEventListener('resize', sync);
		const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
		observer?.observe(node);
		const child = node.firstElementChild;
		if (child) observer?.observe(child);
		return () => {
			window.cancelAnimationFrame(frame);
			node.removeEventListener('scroll', sync);
			window.removeEventListener('resize', sync);
			observer?.disconnect();
		};
	}, [contentKey, ref, sync]);

	return { ...edges, sync };
}
