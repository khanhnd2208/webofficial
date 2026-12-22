import type { Point } from './paperSheet';

/** Seconds a hand spends on the page before it lets go, just past upright. */
export const HOLD_S = 0.78;
const RELEASE_ANGLE = (128 * Math.PI) / 180;

/**
 * The path of a hand turning a page: it lifts the foot corner, carries it over the spine a little
 * closer than the paper is long, so the sheet bows, and lets go while it is still moving.
 */
export function handAt(time: number, width: number): Point | null {
	if (time >= HOLD_S) return null;
	const t = time / HOLD_S;
	// Smooth start, quickest over the spine, still drifting when the fingers open.
	const s = 0.72 * t * t * (3 - 2 * t) + 0.28 * t * t;
	const angle = RELEASE_ANGLE * s;
	const reach = width * (0.985 - 0.13 * Math.sin(Math.PI * Math.min(1, s * 1.15)));
	return { x: Math.cos(angle) * reach, z: Math.sin(angle) * reach };
}

/**
 * A visitor's own hand: `along` is where the pointer is, from 1 at the edge of the right page to
 * -1 on the left. The fingers follow the arc the paper allows, and lag a moment behind the pointer.
 */
export class PointerHand {
	private along: number;
	private last = 0;
	target: number;

	/** `from` is the side the page lies on when the hand takes it. */
	constructor(
		private readonly width: number,
		from: 1 | -1,
	) {
		this.along = from;
		this.target = from;
	}

	at(time: number): Point {
		const passed = time - this.last;
		this.last = time;
		this.along += (this.target - this.along) * (1 - Math.exp(-passed / 0.045));
		const along = Math.max(-0.985, Math.min(0.985, this.along));
		// Never quite taut: paper held at both ends still bows.
		const arc = Math.sqrt(1 - along * along) * 0.9;
		return { x: along * this.width, z: arc * this.width };
	}
}
