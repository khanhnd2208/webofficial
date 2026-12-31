/** Geometry of the week calendar: half-hour rows, one column per day. */

import { overlaps, type Span } from './rules';
import { DAY_MS, dayStart, SLOT_MS } from './time';

export const ROWS = DAY_MS / SLOT_MS;

export type DragKind = 'create' | 'move' | 'start' | 'end';

/** A half-hour cell: which day column, which row. */
export interface Cell {
	day: number;
	row: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function cellAt(
	x: number,
	y: number,
	box: { left: number; top: number; width: number; height: number },
	columns: number,
): Cell {
	return {
		day: clamp(Math.floor(((x - box.left) / box.width) * columns), 0, columns - 1),
		row: clamp(Math.floor(((y - box.top) / box.height) * ROWS), 0, ROWS - 1),
	};
}

/** The span a drag draws: `from` is where it began, `to` where the pointer is now. */
export function dragSpan(
	kind: DragKind,
	from: Cell,
	to: Cell,
	days: readonly string[],
	original: Span | null,
): Span {
	const at = (day: number, row: number) => dayStart(days[day])! + row * SLOT_MS;
	if (kind === 'create' || !original) {
		return {
			start: at(from.day, Math.min(from.row, to.row)),
			end: at(from.day, Math.max(from.row, to.row) + 1),
		};
	}
	if (kind === 'start') {
		return { start: Math.min(at(from.day, to.row), original.end - SLOT_MS), end: original.end };
	}
	if (kind === 'end') {
		return {
			start: original.start,
			end: Math.max(at(from.day, to.row + 1), original.start + SLOT_MS),
		};
	}
	const length = (original.end - original.start) / SLOT_MS;
	const top = (original.start - at(from.day, 0)) / SLOT_MS;
	const start = at(to.day, clamp(top + to.row - from.row, 0, ROWS - length));
	return { start, end: start + length * SLOT_MS };
}

/** Side-by-side lanes for spans that overlap, so none hides another. */
export function layLanes<T extends Span>(
	items: readonly T[],
): (T & { lane: number; lanes: number })[] {
	const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
	const placed: (T & { lane: number; lanes: number })[] = [];
	let cluster: typeof placed = [];
	let clusterEnd = -Infinity;
	const close = () => {
		const lanes = Math.max(0, ...cluster.map(({ lane }) => lane + 1));
		for (const item of cluster) item.lanes = lanes;
		cluster = [];
	};
	for (const item of sorted) {
		if (item.start >= clusterEnd) close();
		let lane = 0;
		while (cluster.some((other) => other.lane === lane && overlaps(other, item))) lane += 1;
		const next = { ...item, lane, lanes: 1 };
		cluster.push(next);
		placed.push(next);
		clusterEnd = cluster.length === 1 ? item.end : Math.max(clusterEnd, item.end);
	}
	close();
	return placed;
}
