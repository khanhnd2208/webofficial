/**
 * Which cases this browser has finished, plus the last one, so the random
 * pick can prefer unsolved cases and avoid repeating the case just done.
 */

const CHANGE_EVENT = 'case-study-progress';
const doneKey = (caseId: string) => `case-study:${caseId}`;
const LAST_KEY = 'case-study:last';

function read(key: string) {
	try {
		return window.localStorage.getItem(key);
	} catch {
		return null;
	}
}

function write(key: string, value: string) {
	try {
		window.localStorage.setItem(key, value);
	} catch {
		// Storage blocked: the page still works, it just forgets.
	}
}

export function isCaseDone(caseId: string) {
	const raw = read(doneKey(caseId));
	if (!raw) return false;
	try {
		const value: unknown = JSON.parse(raw);
		return (
			Boolean(value) && typeof value === 'object' && (value as { done?: unknown }).done === true
		);
	} catch {
		return false;
	}
}

export function lastCaseId() {
	return read(LAST_KEY);
}

export function markCaseDone(caseId: string) {
	write(doneKey(caseId), JSON.stringify({ done: true, completedAt: Date.now() }));
	write(LAST_KEY, caseId);
	window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function subscribeCaseProgress(onChange: () => void) {
	window.addEventListener('storage', onChange);
	window.addEventListener(CHANGE_EVENT, onChange);
	return () => {
		window.removeEventListener('storage', onChange);
		window.removeEventListener(CHANGE_EVENT, onChange);
	};
}

/**
 * Picks a case at random: unsolved ones first, never the case just finished
 * when another is available. `random` returns a number in [0, 1).
 */
export function pickRandomCase(
	ids: string[],
	doneIds: ReadonlySet<string>,
	lastId: string | null,
	random: () => number = Math.random,
): string | null {
	if (!ids.length) return null;
	const notLast = ids.length > 1 ? ids.filter((id) => id !== lastId) : ids;
	const unsolved = notLast.filter((id) => !doneIds.has(id));
	const pool = unsolved.length ? unsolved : notLast;
	return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
}
