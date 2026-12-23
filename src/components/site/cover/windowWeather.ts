/**
 * A branch outside the window. It is a heavy, lightly damped spring: a gust pushes it, and it keeps
 * swinging at its own pace after the wind has gone. The leaves on it are lighter and quicker.
 */

const TAU = Math.PI * 2;
const BRANCH = { hertz: 0.42, damping: 0.13 };
const LEAVES = { hertz: 1.7, damping: 0.16 };
const STEP = 1 / 120;

interface Swing {
	at: number;
	speed: number;
}

export class Branch {
	/** Both around -1…1; the caller decides how far that is on the page. */
	readonly sway: Swing = { at: 0, speed: 0 };
	readonly flutter: Swing = { at: 0, speed: 0 };
	private time = 0;
	private spare = 0;
	private gust = { start: 0, length: 0, strength: 0, phase: 0 };

	/** A gust rises fast, falls slowly, and is never steady while it blows. */
	blow(strength: number, length: number, phase = 0) {
		this.gust = { start: this.time, length, strength, phase };
	}

	wind(): number {
		const { start, length, strength, phase } = this.gust;
		const t = (this.time - start) / length;
		if (length === 0 || t < 0 || t > 1) return 0;
		const envelope = Math.sin(Math.PI * Math.sqrt(t)) ** 2;
		const eddies =
			0.65 +
			0.22 * Math.sin(this.time * 2.3 + phase) +
			0.13 * Math.sin(this.time * 5.9 + phase * 1.7);
		return strength * envelope * eddies;
	}

	advance(seconds: number) {
		this.spare += Math.min(seconds, 0.05);
		while (this.spare >= STEP) {
			this.spare -= STEP;
			this.time += STEP;
			const wind = this.wind();
			swing(this.sway, BRANCH, wind);
			// Leaves shiver with the speed of the air past them, not with its pressure.
			swing(this.flutter, LEAVES, wind * 0.8 * Math.sin(this.time * TAU * 1.45));
		}
	}

	get still() {
		const quiet = ({ at, speed }: Swing) => Math.abs(at) < 0.004 && Math.abs(speed) < 0.01;
		return (
			this.wind() === 0 &&
			this.time >= this.gust.start + this.gust.length &&
			quiet(this.sway) &&
			quiet(this.flutter)
		);
	}
}

function swing(state: Swing, { hertz, damping }: typeof BRANCH, push: number) {
	const w = TAU * hertz;
	state.speed += (w * w * (push - state.at) - 2 * damping * w * state.speed) * STEP;
	state.at += state.speed * STEP;
}

/** The branch hangs in from the upper right, so its shadow turns about that corner. */
export function branchTransform({ sway, flutter }: Branch): string {
	const turn = sway.at * 1.9 + flutter.at * 0.35;
	const slide = sway.at * -0.9 + flutter.at * 0.25;
	return `translate3d(${slide.toFixed(3)}%, ${(flutter.at * 0.2).toFixed(3)}%, 0) rotate(${turn.toFixed(3)}deg)`;
}
