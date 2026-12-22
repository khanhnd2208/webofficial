/**
 * One sheet of the cover notebook as a thin elastic strip, in SI units. The page bends, falls and
 * lands because of the numbers below, not because of an easing curve.
 *
 * The cross-section is a chain of nodes from the spine to the free edge, solved with extended
 * position-based dynamics (small steps, one iteration). Two chains, at the head and the foot of
 * the page, are tied together by paper's resistance to twisting; the surface between them is
 * straight, which keeps it close to a developable sheet: paper bends, it does not stretch.
 */

/** Width of the real page, spine to edge. Everything else follows from this scale. */
export const PAGE_WIDTH_M = 0.15;

export const SEGMENTS = 24;
const SUBSTEPS = 32;
const FRAME = 1 / 60;

const GRAVITY = 9.81;
/** 90 g/m² notebook paper. */
const PAPER_MASS = 0.09;
/** Bending stiffness of that paper (N·m): it droops visibly over about 7 cm. */
const BENDING = 3.4e-4;
const AIR_DENSITY = 1.2;
/** A moving sheet drags about this much air along with it (kg/m²), more than its own mass. */
const ADDED_MASS = 0.11;
const DRAG = 1.4;
/** Air has to leave sideways before the page can touch down; below this gap it cushions. */
const CUSHION_GAP = 0.02;
/** How firmly the head of the page follows the foot (1/s²). */
const TWIST = 260;
/** Fibres rubbing inside the bend: takes the ringing out (1/s). */
const INNER_FRICTION = 5;

const INERTIA = PAPER_MASS + ADDED_MASS;
const FALL = (GRAVITY * PAPER_MASS) / INERTIA;

export interface Point {
	x: number;
	z: number;
}

export interface Chain {
	x: Float64Array;
	z: Float64Array;
	vx: Float64Array;
	vz: Float64Array;
}

/** x runs from the spine to the right, z up from the paper below. */
export class PaperSheet {
	readonly segments = SEGMENTS;
	readonly head: Chain;
	readonly foot: Chain;
	private readonly step: number;
	private readonly px = new Float64Array(SEGMENTS + 1);
	private readonly pz = new Float64Array(SEGMENTS + 1);
	private spare = 0;
	/** Seconds simulated so far. */
	time = 0;

	/** Starts flat on the right-hand page (1) or the left-hand one (-1). */
	constructor(
		side: 1 | -1 = 1,
		readonly width = PAGE_WIDTH_M,
	) {
		this.step = width / SEGMENTS;
		this.head = this.flat(side);
		this.foot = this.flat(side);
	}

	private flat(side: 1 | -1): Chain {
		const n = SEGMENTS + 1;
		return {
			x: Float64Array.from({ length: n }, (_, i) => i * this.step * side),
			z: new Float64Array(n),
			vx: new Float64Array(n),
			vz: new Float64Array(n),
		};
	}

	/**
	 * Advances real time in equal small steps. `hand` says where a finger holds the free edge at a
	 * given moment, or null once it has let go; `grip` is how far down the edge, 0 head to 1 foot.
	 */
	advance(seconds: number, hand: (time: number) => Point | null, grip = 1) {
		this.spare += Math.min(seconds, 0.05);
		const h = FRAME / SUBSTEPS;
		while (this.spare >= h) {
			this.spare -= h;
			this.time += h;
			this.tie(h);
			const finger = hand(this.time);
			this.solve(this.foot, h, finger, grip);
			this.solve(this.head, h, finger, 1 - grip);
		}
	}

	/** Twist: each ruling between head and foot pulls its two ends level. */
	private tie(h: number) {
		const { head, foot } = this;
		for (let i = 1; i <= SEGMENTS; i += 1) {
			const ax = (foot.x[i] - head.x[i]) * TWIST * h;
			const az = (foot.z[i] - head.z[i]) * TWIST * h;
			const dx = (foot.vx[i] - head.vx[i]) * 9 * h;
			const dz = (foot.vz[i] - head.vz[i]) * 9 * h;
			head.vx[i] += ax + dx;
			head.vz[i] += az + dz;
			foot.vx[i] -= ax + dx;
			foot.vz[i] -= az + dz;
		}
	}

	private solve(chain: Chain, h: number, finger: Point | null, hold: number) {
		const { x, z, vx, vz } = chain;
		const { px, pz, step } = this;
		const n = SEGMENTS;

		for (let i = 1; i <= n; i += 1) {
			vz[i] -= FALL * h;
			this.air(chain, i, h);
			px[i] = x[i];
			pz[i] = z[i];
			x[i] += vx[i] * h;
			z[i] += vz[i] * h;
		}
		px[0] = 0;
		pz[0] = 0;

		const mass = INERTIA * step;
		const w = 1 / mass;
		// Bending energy B·θ²/(2·step) per hinge, written as an XPBD compliance.
		const alpha = step / BENDING / (h * h);
		for (let i = 1; i < n; i += 1) this.bend(chain, i, w, alpha);
		if (finger && hold > 0.05) {
			const pull = 0.55 * hold;
			x[n] += (finger.x - x[n]) * pull;
			z[n] += (finger.z - z[n]) * pull;
		}
		// Twice, outwards then back, so the pull of the finger reaches the spine within one step.
		for (let i = 1; i <= n; i += 1) this.link(chain, i);
		for (let i = n; i >= 1; i -= 1) this.link(chain, i);
		for (let i = 1; i <= n; i += 1) if (z[i] < 0) z[i] = 0;

		const keep = 1 / h;
		for (let i = 1; i <= n; i += 1) {
			vx[i] = (x[i] - px[i]) * keep;
			vz[i] = (z[i] - pz[i]) * keep;
			// Paper on paper does not slide.
			if (z[i] === 0) vx[i] *= 0.9;
		}
		const rub = INNER_FRICTION * h * 8;
		for (let i = 1; i < n; i += 1) {
			vx[i] += ((vx[i - 1] + vx[i + 1]) / 2 - vx[i]) * rub;
			vz[i] += ((vz[i - 1] + vz[i + 1]) / 2 - vz[i]) * rub;
		}
	}

	/** Pressure drag acts along the normal, and grows as the gap to the page below closes. */
	private air(chain: Chain, i: number, h: number) {
		const { x, z, vx, vz } = chain;
		const next = Math.min(SEGMENTS, i + 1);
		const tx = x[next] - x[i - 1];
		const tz = z[next] - z[i - 1];
		const length = Math.hypot(tx, tz) || 1;
		const nx = -tz / length;
		const nz = tx / length;
		const across = vx[i] * nx + vz[i] * nz;
		const landing = vz[i] < 0 ? (CUSHION_GAP / (z[i] + 0.002)) ** 2 : 0;
		const k = ((0.5 * AIR_DENSITY * DRAG) / INERTIA) * (1 + landing) * Math.abs(across) * h;
		const lost = across - across / (1 + k);
		vx[i] -= lost * nx;
		vz[i] -= lost * nz;
	}

	private link({ x, z }: Chain, i: number) {
		const dx = x[i] - x[i - 1];
		const dz = z[i] - z[i - 1];
		const length = Math.hypot(dx, dz) || 1e-9;
		const fix = (length - this.step) / length;
		const share = i === 1 ? 0 : 0.5;
		x[i - 1] += dx * fix * share;
		z[i - 1] += dz * fix * share;
		x[i] -= dx * fix * (1 - share);
		z[i] -= dz * fix * (1 - share);
	}

	private bend({ x, z }: Chain, i: number, w: number, alpha: number) {
		const ax = x[i] - x[i - 1];
		const az = z[i] - z[i - 1];
		const bx = x[i + 1] - x[i];
		const bz = z[i + 1] - z[i];
		const angle = Math.atan2(ax * bz - az * bx, ax * bx + az * bz);
		const a2 = ax * ax + az * az;
		const b2 = bx * bx + bz * bz;
		// Gradients of the hinge angle with respect to its outer nodes; the middle balances them.
		const gax = -az / a2;
		const gaz = ax / a2;
		const gcx = -bz / b2;
		const gcz = bx / b2;
		const gbx = -gax - gcx;
		const gbz = -gaz - gcz;
		const wa = i === 1 ? 0 : w;
		const sum = wa * (gax ** 2 + gaz ** 2) + w * (gbx ** 2 + gbz ** 2 + gcx ** 2 + gcz ** 2);
		const lambda = -angle / (sum + alpha);
		x[i - 1] += wa * lambda * gax;
		z[i - 1] += wa * lambda * gaz;
		x[i] += w * lambda * gbx;
		z[i] += w * lambda * gbz;
		x[i + 1] += w * lambda * gcx;
		z[i + 1] += w * lambda * gcz;
	}

	/** Highest point above the page below, in metres. */
	get lift() {
		return Math.max(...this.head.z, ...this.foot.z);
	}

	/** Sideways speed of the free edge, in page widths per second. */
	get drift() {
		return (this.head.vx[SEGMENTS] + this.foot.vx[SEGMENTS]) / 2 / this.width;
	}

	/** -1 when the free edge lies on the left page, 1 on the right. */
	get side() {
		return (this.head.x[SEGMENTS] + this.foot.x[SEGMENTS]) / 2 / this.width;
	}
}
