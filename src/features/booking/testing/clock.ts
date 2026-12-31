import { atTime as parseTime } from '../domain/time';

export { HOUR_MS } from '../domain/time';

/** A Vietnam time that must exist, for test fixtures. */
export function atTime(day: string, time: string): number {
	const instant = parseTime(day, time);
	if (instant === null) throw new Error(`No such time: ${day} ${time}`);
	return instant;
}
