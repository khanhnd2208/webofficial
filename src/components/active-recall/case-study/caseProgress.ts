/**
 * A learner's work on each case, kept in this browser only: their answers,
 * which model answers they opened, and their hint picks.
 */

export type CaseProgress = {
	answers: Record<string, string>;
	revealed: string[];
	hintPicks: string[];
	hintChecked: boolean;
	updatedAt: number;
};

export const EMPTY_CASE_PROGRESS: CaseProgress = {
	answers: {},
	revealed: [],
	hintPicks: [],
	hintChecked: false,
	updatedAt: 0,
};

const CHANGE_EVENT = 'case-study-progress';
const keyOf = (caseId: string) => `case-study:${caseId}`;

function isRecord(value: unknown): value is Record<string, unknown> {
	return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function stringArray(value: unknown) {
	return Array.isArray(value)
		? value.filter((item): item is string => typeof item === 'string')
		: [];
}

export function parseCaseProgress(raw: string | null): CaseProgress {
	if (!raw) return EMPTY_CASE_PROGRESS;
	try {
		const value: unknown = JSON.parse(raw);
		if (!isRecord(value)) return EMPTY_CASE_PROGRESS;
		const answers: Record<string, string> = {};
		if (isRecord(value.answers)) {
			for (const [label, text] of Object.entries(value.answers)) {
				if (typeof text === 'string') answers[label] = text;
			}
		}
		return {
			answers,
			revealed: stringArray(value.revealed),
			hintPicks: stringArray(value.hintPicks),
			hintChecked: value.hintChecked === true,
			updatedAt: typeof value.updatedAt === 'number' ? value.updatedAt : 0,
		};
	} catch {
		return EMPTY_CASE_PROGRESS;
	}
}

export function readCaseProgressRaw(caseId: string): string | null {
	try {
		return window.localStorage.getItem(keyOf(caseId));
	} catch {
		return null;
	}
}

export function writeCaseProgress(caseId: string, progress: CaseProgress) {
	try {
		window.localStorage.setItem(
			keyOf(caseId),
			JSON.stringify({ ...progress, updatedAt: Date.now() }),
		);
	} catch {
		// Storage full or blocked: the page still works, it just forgets.
	}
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

export type CaseStatus = 'new' | 'started' | 'done';

export function caseStatus(progress: CaseProgress, questionLabels: string[] | number): CaseStatus {
	const total = typeof questionLabels === 'number' ? questionLabels : questionLabels.length;
	if (total > 0 && new Set(progress.revealed).size >= total) return 'done';
	const wrote = Object.values(progress.answers).some((text) => text.trim());
	return wrote || progress.revealed.length || progress.hintChecked ? 'started' : 'new';
}
