'use client';

import { useEffect, type RefObject } from 'react';

import { Branch, branchTransform } from './windowWeather';

const between = (low: number, high: number) => low + Math.random() * (high - low);
const isDay = () => document.documentElement.dataset.coverAtmosphere !== 'night';

/**
 * Wind in the leaves and, now and then, a cloud across the sun. Nothing runs between gusts: the
 * page is still most of the time, like a desk is, and costs nothing while it is.
 */
export function useWindowWeather(ref: RefObject<HTMLElement | null>, enabled: boolean) {
	useEffect(() => {
		const light = ref.current;
		const leaves = light?.querySelector<HTMLElement>('.notebook-leaves');
		const beam = light?.querySelector<HTMLElement>('.notebook-beam');
		const cloud = light?.parentElement?.querySelector<HTMLElement>('.notebook-cloud');
		if (!leaves || !beam || !cloud || !enabled) return;

		const branch = new Branch();
		let frame = 0;
		let last = 0;
		const step = (now: number) => {
			branch.advance((now - last) / 1000);
			last = now;
			leaves.style.transform = branchTransform(branch);
			frame = branch.still ? 0 : requestAnimationFrame(step);
		};
		const gust = (strength: number) => {
			branch.blow(strength, between(3, 5.5), between(0, 6));
			if (frame) return;
			last = performance.now();
			frame = requestAnimationFrame(step);
		};

		let passing: Animation[] = [];
		const overcast = () => {
			// The edge of a cloud is thinner than its middle, and the far edge is never the same length.
			const timing = { duration: between(9000, 13000), easing: 'linear' };
			const over = (clear: number, covered: number) => [
				{ opacity: clear, easing: 'ease-in-out' },
				{ opacity: covered, offset: 0.24, easing: 'linear' },
				{ opacity: covered, offset: 0.6, easing: 'ease-in-out' },
				{ opacity: clear },
			];
			passing = [beam.animate(over(1, 0.3), timing), cloud.animate(over(0, 1), timing)];
		};

		const timers = new Set<number>();
		const every = (low: number, high: number, first: number, run: () => void) => {
			const wait = (ms: number) => {
				const timer = window.setTimeout(() => {
					timers.delete(timer);
					if (isDay() && !document.hidden) run();
					wait(between(low, high));
				}, ms);
				timers.add(timer);
			};
			wait(first);
		};
		every(8000, 17000, 500, () => gust(between(0.45, 1)));
		every(34000, 60000, between(20000, 30000), overcast);

		return () => {
			timers.forEach((timer) => window.clearTimeout(timer));
			passing.forEach((animation) => animation.cancel());
			cancelAnimationFrame(frame);
		};
	}, [ref, enabled]);
}
