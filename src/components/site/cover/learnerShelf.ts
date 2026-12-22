import { useEffect, useState } from 'react';

import type { LearnerShelf } from '@/types/learnerShelf';

/**
 * A signed-in learner's own courses for the Học tập spread. `/khoa-hoc` has them on the page
 * already; when the book was opened elsewhere they are fetched once the session is known, so they
 * are printed before the visitor turns to them. Until then, or if that fails, null: the spread
 * then shows the open courses without progress.
 */
export function useLearnerShelf(signedIn: boolean, onPage: LearnerShelf | null) {
	const [fetched, setFetched] = useState<LearnerShelf | null>(null);
	useEffect(() => {
		if (!signedIn || onPage) return;
		const request = new AbortController();
		fetch('/api/learn/shelf', { signal: request.signal })
			.then((response) => (response.ok ? response.json() : null))
			.then((body: { data?: LearnerShelf } | null) => {
				if (body?.data) setFetched(body.data);
			})
			.catch(() => undefined);
		return () => request.abort();
	}, [signedIn, onPage]);
	return signedIn ? (onPage ?? fetched) : null;
}
