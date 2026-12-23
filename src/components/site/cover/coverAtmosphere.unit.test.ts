import { afterEach, describe, expect, it, vi } from 'vitest';

import {
	COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT,
	parseAtmosphereParam,
	runAtmosphereViewTransition,
} from './coverAtmosphere';

describe('coverAtmosphere helpers', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it.each([
		['', null, 'dawn'],
		['', 'night', 'night'],
		['?mode=dawn', 'night', 'dawn'],
		['?mode=night', null, 'night'],
		['?mode=dark', 'later', 'dawn'],
	])('opens a page at %j with %j stored in %s, whatever the hour', (search, stored, expected) => {
		const dataset: Record<string, string> = {};
		vi.stubGlobal('document', { documentElement: { dataset } });
		vi.stubGlobal('location', { search });
		vi.stubGlobal('localStorage', { getItem: () => stored });
		new Function(COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT)();
		expect(dataset.coverAtmosphere).toBe(expected);
	});

	it('opens in light when storage is blocked', () => {
		const dataset: Record<string, string> = {};
		vi.stubGlobal('document', { documentElement: { dataset } });
		vi.stubGlobal('location', { search: '' });
		vi.stubGlobal('localStorage', {
			getItem: () => {
				throw new Error('blocked');
			},
		});
		new Function(COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT)();
		expect(dataset.coverAtmosphere).toBe('dawn');
	});

	it('parses only valid atmosphere overrides', () => {
		expect(parseAtmosphereParam('dawn')).toBe('dawn');
		expect(parseAtmosphereParam('night')).toBe('night');
		expect(parseAtmosphereParam('dark')).toBeNull();
		expect(parseAtmosphereParam(null)).toBeNull();
		expect(parseAtmosphereParam(undefined)).toBeNull();
	});

	it('cancels an in-flight View Transition cleanly on rapid toggles without stale cleanup', async () => {
		const classSet = new Set<string>();
		const styleProps = new Map<string, string>();
		const skipFirst = vi.fn();
		let resolveFirst!: () => void;
		let resolveSecond!: () => void;
		const firstFinished = new Promise<void>((r) => {
			resolveFirst = r;
		});
		const secondFinished = new Promise<void>((r) => {
			resolveSecond = r;
		});

		let callCount = 0;
		vi.stubGlobal('window', { innerWidth: 1440, innerHeight: 900 });
		vi.stubGlobal('document', {
			documentElement: {
				classList: {
					add: (c: string) => classSet.add(c),
					remove: (c: string) => classSet.delete(c),
				},
				style: {
					setProperty: (k: string, v: string) => styleProps.set(k, v),
				},
			},
			startViewTransition: (cb: () => void) => {
				callCount += 1;
				cb();
				return callCount === 1
					? { finished: firstFinished, skipTransition: skipFirst }
					: { finished: secondFinished, skipTransition: vi.fn() };
			},
		});

		const finishFirst = vi.fn();
		const finishSecond = vi.fn();
		const commit = vi.fn();

		runAtmosphereViewTransition({
			clientX: 400,
			clientY: 300,
			reduced: false,
			commit,
			onFinish: finishFirst,
		});
		expect(classSet.has('cover-blooming')).toBe(true);

		runAtmosphereViewTransition({
			clientX: 420,
			clientY: 310,
			reduced: false,
			commit,
			onFinish: finishSecond,
		});
		expect(skipFirst).toHaveBeenCalledTimes(1);
		expect(commit).toHaveBeenCalledTimes(2);

		resolveFirst();
		await Promise.resolve();
		await Promise.resolve();
		// Stale first transition must NOT strip cover-blooming while second is still running
		expect(classSet.has('cover-blooming')).toBe(true);
		expect(finishFirst).not.toHaveBeenCalled();

		resolveSecond();
		await Promise.resolve();
		await Promise.resolve();
		expect(classSet.has('cover-blooming')).toBe(false);
		expect(finishSecond).toHaveBeenCalledTimes(1);
	});
});
