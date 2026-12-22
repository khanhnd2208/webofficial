import { describe, expect, it } from 'vitest';

import { PaperSheet, type Chain, type Point } from './paperSheet';
import { handAt, HOLD_S, PointerHand } from './turningHand';

const FRAME = 1 / 60;

const lengthOf = ({ x, z }: Chain) =>
	x.reduce((sum, _, i) => (i ? sum + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]) : 0), 0);

/** Runs until the page lies flat again and returns how long that took. */
function settle(sheet: PaperSheet, hand: (time: number) => Point | null, onFrame?: () => void) {
	for (let i = 0; i < 300; i += 1) {
		sheet.advance(FRAME, hand);
		onFrame?.();
		if (hand(sheet.time) === null && sheet.lift < 0.0012) return sheet.time;
	}
	throw new Error('The page never landed');
}

describe('PaperSheet', () => {
	it('stays flat when nobody touches it', () => {
		const sheet = new PaperSheet();
		for (let i = 0; i < 60; i += 1) sheet.advance(FRAME, () => null);
		expect(sheet.lift).toBe(0);
		expect(sheet.side).toBeCloseTo(1, 3);
	});

	it('lands on the left, soon after the hand lets go', () => {
		const sheet = new PaperSheet();
		const landed = settle(sheet, (time) => handAt(time, sheet.width));
		expect(sheet.side).toBeCloseTo(-1, 2);
		expect(landed).toBeGreaterThan(HOLD_S + 0.1);
		expect(landed).toBeLessThan(1.4);
	});

	it('turns back from the left the same way', () => {
		const sheet = new PaperSheet(-1);
		expect(sheet.side).toBeCloseTo(-1, 3);
		settle(sheet, (time) => {
			const at = handAt(time, sheet.width);
			return at && { x: -at.x, z: at.z };
		});
		expect(sheet.side).toBeCloseTo(1, 2);
	});

	it('bends without stretching', () => {
		const sheet = new PaperSheet();
		let worst = 0;
		settle(
			sheet,
			(time) => handAt(time, sheet.width),
			() => {
				for (const chain of [sheet.head, sheet.foot]) {
					worst = Math.max(worst, Math.abs(lengthOf(chain) / sheet.width - 1));
				}
			},
		);
		expect(worst).toBeLessThan(0.03);
	});

	it('peels from the held corner while the head of the page still lies down', () => {
		const sheet = new PaperSheet();
		while (sheet.time < 0.2) sheet.advance(FRAME, (time) => handAt(time, sheet.width));
		const edge = sheet.segments;
		expect(sheet.foot.z[edge]).toBeGreaterThan(sheet.head.z[edge] * 2);
		expect(sheet.foot.z[edge / 2]).toBeLessThan(sheet.foot.z[edge] / 4);
	});

	it.each([
		{ along: 0.55, side: 1 },
		{ along: -0.45, side: -1 },
	])('falls to the side it was let go on ($along)', ({ along, side }) => {
		const sheet = new PaperSheet();
		const pointer = new PointerHand(sheet.width, 1);
		pointer.target = along;
		settle(sheet, (time) => (time < 0.7 ? pointer.at(time) : null));
		expect(sheet.side).toBeCloseTo(side, 1);
	});

	it('moves the same whatever the screen refresh rate', () => {
		const at = (rate: number) => {
			const sheet = new PaperSheet();
			for (let i = 0; i < rate / 2; i += 1)
				sheet.advance(1 / rate, (time) => handAt(time, sheet.width));
			return sheet.foot.x[sheet.segments];
		};
		expect(Math.abs(at(120) - at(30))).toBeLessThan(0.002);
	});
});
