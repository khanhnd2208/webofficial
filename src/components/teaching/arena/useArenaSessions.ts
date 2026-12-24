'use client';

import { useState } from 'react';

import { teachingApi } from '@/components/teaching/admin/api';
import type {
	RecallArenaData,
	TeachingParticipationMutationResult,
} from '@/features/teaching/types';

import { isCpFinalized, isCpReopened } from './arenaGame';
import { arenaErrorMessage } from './arenaTurnLog';

/**
 * The course's sessions as the arena sees them, and the actions that open CP
 * grading for a week and finalize again a week that had to be reopened.
 */
export function useArenaSessions(data: RecallArenaData, onError: (message: string) => void) {
	const [sessions, setSessions] = useState(() => data.classes.flatMap((item) => item.sessions));
	// A refresh of attendance brings the current locks too.
	const [loaded, setLoaded] = useState(data);
	if (loaded !== data) {
		setLoaded(data);
		setSessions(data.classes.flatMap((item) => item.sessions));
	}
	const [openingCpId, setOpeningCpId] = useState<string | null>(null);

	async function changeCp(sessionId: string, action: 'open' | 'unfinalize' | 'finalize') {
		setOpeningCpId(sessionId);
		try {
			const result = await teachingApi<TeachingParticipationMutationResult>(
				`/api/admin/teaching/sessions/${sessionId}/participation/lock`,
				{
					method: 'PATCH',
					body: JSON.stringify({ action }),
				},
			);
			setSessions((previous) =>
				previous.map((item) => (item.id === result.session.id ? result.session : item)),
			);
		} catch (error) {
			onError(arenaErrorMessage(error));
		} finally {
			setOpeningCpId(null);
		}
	}

	async function openCp(sessionId: string) {
		const session = sessions.find((item) => item.id === sessionId);
		if (session) await changeCp(sessionId, isCpFinalized(session) ? 'unfinalize' : 'open');
	}

	return {
		sessions,
		openingCpId,
		openCp,
		reopened: sessions.filter(isCpReopened),
		finalizeCp: (sessionId: string) => changeCp(sessionId, 'finalize'),
	};
}
