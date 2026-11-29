import {
	formatDateTimeVi,
	formatDayVi,
	formatDuration as sharedFormatDuration,
} from '@/components/admin/analytics/format';
import { routes } from '@/config/routes';

export const formatDuration = sharedFormatDuration;
export const formatDate = formatDateTimeVi;
export const formatDay = formatDayVi;

export type LearnReportUrlState = {
	course: string;
	days?: number | null;
	start?: string;
	end?: string;
	tab?: string;
	page?: number;
	user?: string;
	sessionPage?: number;
};

export function learnReportHref(state: LearnReportUrlState): string {
	const params = new URLSearchParams();
	if (state.course) params.set('course', state.course);
	if (state.days) {
		params.set('days', String(state.days));
	} else if (state.start && state.end) {
		params.set('start', state.start);
		params.set('end', state.end);
	}
	if (state.tab && state.tab !== 'overview') params.set('tab', state.tab);
	if (state.page && state.page > 1) params.set('page', String(state.page));
	if (state.user) {
		params.set('user', state.user);
		params.set('sessionPage', String(state.sessionPage ?? 1));
	}
	return `${routes.admin.learnAnalytics}?${params.toString()}`;
}

export function learnExportHref(state: LearnReportUrlState, view: string): string {
	const params = new URLSearchParams();
	params.set('course', state.course || 'all');
	if (state.days) {
		params.set('days', String(state.days));
	} else if (state.start && state.end) {
		params.set('start', state.start);
		params.set('end', state.end);
	}
	params.set('view', view);
	return `/api/admin/learn/analytics/export?${params.toString()}`;
}

/** Backwards-compatible signature used in existing tests and links. */
export function reportHref(
	course: string,
	days: number,
	page: number,
	user?: string,
	sessionPage = 1,
): string {
	const params = new URLSearchParams({ course, days: String(days), page: String(page) });
	if (user) {
		params.set('user', user);
		params.set('sessionPage', String(sessionPage));
	}
	return `${routes.admin.learnAnalytics}?${params}${user ? '#learner-study-title' : ''}`;
}
