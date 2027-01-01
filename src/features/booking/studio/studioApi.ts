import { adminFetch } from '@/lib/admin/client';

import type { OwnerDecisionInput } from '../schemas';
import type { AdminOverview } from '../types';

const BASE = '/api/admin/booking';

const send = <T>(path: string, method: string, body: object) =>
	adminFetch<T>(`${BASE}${path}`, { method, body: JSON.stringify(body) });

export const studioApi = {
	overview: (week: string) =>
		adminFetch<AdminOverview>(`${BASE}?week=${week}`, { cache: 'no-store' }),
	open: () => send('', 'POST', {}),
	setAccepting: (accepting: boolean) => send('', 'PATCH', { accepting }),
	addWindow: (start: number, end: number, weeks: number) =>
		send('/windows', 'POST', { start, end, weeks }),
	updateWindow: (id: string, start: number, end: number) =>
		send(`/windows/${id}`, 'PATCH', { start, end }),
	removeWindow: (id: string, following: boolean) => send(`/windows/${id}`, 'DELETE', { following }),
	addBusy: (start: number, end: number, weeks: number) =>
		send('/busy', 'POST', { start, end, weeks }),
	updateBusy: (id: string, start: number, end: number) =>
		send(`/busy/${id}`, 'PATCH', { start, end }),
	removeBusy: (id: string, following: boolean) => send(`/busy/${id}`, 'DELETE', { following }),
	decide: (id: string, decision: OwnerDecisionInput) =>
		send<{ toldOthers: number }>(`/appointments/${id}`, 'PATCH', decision),
};
