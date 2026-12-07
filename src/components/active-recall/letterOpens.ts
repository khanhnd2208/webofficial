/**
 * Tells the server the first time this browser opened each lecturer letter,
 * so Studio can count readers. A letter is reported once per browser: the ids
 * already reported are kept next to the read list in localStorage.
 */
const REPORTED_KEY = 'recall-letters:reported';
const MAX_REMEMBERED = 300;
/** Ids sent from this page load, so a slow reply is not sent twice. */
const inFlight = new Set<string>();

function reportedIds(): Set<string> {
	try {
		const parsed: unknown = JSON.parse(window.localStorage.getItem(REPORTED_KEY) ?? '[]');
		return new Set(Array.isArray(parsed) ? parsed.filter((id) => typeof id === 'string') : []);
	} catch {
		return new Set();
	}
}

function remember(ids: string[]) {
	const all = reportedIds();
	for (const id of ids) all.add(id);
	try {
		window.localStorage.setItem(REPORTED_KEY, JSON.stringify([...all].slice(-MAX_REMEMBERED)));
	} catch {
		// Blocked storage: the server ignores repeats, so sending again is harmless.
	}
}

/**
 * Reports letters not yet reported from this browser. `before` marks letters
 * that were read before opens were counted (found in the read list on load).
 */
export function reportLetterOpens(ids: string[], before: boolean, classSlug?: string) {
	const done = reportedIds();
	const fresh = ids.filter((id) => !done.has(id) && !inFlight.has(id)).slice(0, 20);
	if (!fresh.length) return;
	for (const id of fresh) inFlight.add(id);
	fetch('/api/active-recall/letters/opened', {
		method: 'POST',
		credentials: 'same-origin',
		keepalive: true,
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ letterIds: fresh, before, ...(classSlug ? { classSlug } : {}) }),
	})
		.then((response) => {
			if (response.ok) remember(fresh);
		})
		.catch(() => {
			// Offline or blocked: try again on the next visit.
		})
		.finally(() => {
			for (const id of fresh) inFlight.delete(id);
		});
}
