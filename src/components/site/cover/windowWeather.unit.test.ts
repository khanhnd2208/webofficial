import { describe, expect, it } from 'vitest';

import { Branch, branchTransform } from './windowWeather';

const FRAME = 1 / 60;

describe('Branch', () => {
	it('is still until the wind blows, swings, then comes to rest', () => {
		const branch = new Branch();
		expect(branch.still).toBe(true);
		branch.blow(1, 4);
		let furthest = 0;
		let seconds = 0;
		do {
			branch.advance(FRAME);
			seconds += FRAME;
			furthest = Math.max(furthest, Math.abs(branch.sway.at));
		} while (!branch.still && seconds < 60);
		expect(furthest).toBeGreaterThan(0.4);
		expect(furthest).toBeLessThan(1.6);
		expect(seconds).toBeGreaterThan(4);
		expect(seconds).toBeLessThan(25);
	});

	it('keeps swinging back past its rest after the gust', () => {
		const branch = new Branch();
		branch.blow(1, 3);
		let back = 0;
		for (let i = 0; i < 60 * 8; i += 1) {
			branch.advance(FRAME);
			back = Math.min(back, branch.sway.at);
		}
		expect(back).toBeLessThan(-0.05);
	});

	it('moves the shadow by a transform only', () => {
		expect(branchTransform(new Branch())).toMatch(/^translate3d\(.+\) rotate\(.+deg\)$/);
	});
});
