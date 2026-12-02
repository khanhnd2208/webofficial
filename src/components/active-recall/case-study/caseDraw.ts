/**
 * Picks a case at random. Nothing about past cases is stored: a student may
 * meet a case again and simply draw the next one. `afterId` is the case the
 * student just closed, skipped when another case exists so one click never
 * hands back the same case. `random` returns a number in [0, 1).
 */
export function pickRandomCase(
	ids: string[],
	afterId: string | null,
	random: () => number = Math.random,
): string | null {
	if (!ids.length) return null;
	const pool = ids.length > 1 ? ids.filter((id) => id !== afterId) : ids;
	return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}

/** Query key the case page adds to the picker link: the case just closed. */
export const AFTER_PARAM = 'after';
