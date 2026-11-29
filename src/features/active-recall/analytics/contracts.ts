import { z } from 'zod';
import type { AnalyticsRhythm } from '@/components/admin/analytics/format';

export const RECALL_SESSION_GAP_MS = 30 * 60_000;
export const RECALL_IDLE_MS = 5 * 60_000;
export const RECALL_LEASE_MS = 2 * 60_000;
export const RECALL_HEARTBEAT_MS = 60_000;
export const RECALL_REPORT_PAGE_SIZE = 25;

export const beginRecallSchema = z.object({
	deckId: z.string().min(1).max(128),
	classSlug: z.string().max(128).optional(),
	clientId: z.string().uuid(),
	visitId: z.string().uuid(),
	claimLease: z.boolean(),
});
export const heartbeatRecallSchema = z
	.object({
		sessionId: z.string().uuid(),
		visitId: z.string().uuid(),
		clientId: z.string().uuid(),
		sequence: z.number().int().min(0).max(2_147_483_647),
		seconds: z.number().int().min(0).max(75),
		interactions: z.number().int().min(0).max(120),
		interactionDay: z
			.string()
			.regex(/^\d{4}-\d{2}-\d{2}$/)
			.optional(),
		answerReveals: z.number().int().min(0).max(120),
		activityAgeSeconds: z.number().int().min(0).max(86_400),
		active: z.boolean(),
		releaseLease: z.boolean(),
	})
	.refine((input) => input.answerReveals <= input.interactions, {
		message: 'Số lượt mở đáp án không hợp lệ',
	});
export type RecallBeginInput = z.infer<typeof beginRecallSchema>;
export type RecallHeartbeatInput = z.infer<typeof heartbeatRecallSchema>;
export type RecallBeginResult = {
	sessionId: string;
	visitId: string;
	lastSequence: number;
	leaseGranted: boolean;
};
export type RecallHeartbeatResult = {
	accepted: boolean;
	leaseGranted: boolean;
	lastSequence: number;
};
export type RecallReportFilters = {
	start: string;
	end: string;
	course: string;
	class: string;
	deck: string;
	visitor: string;
	page: number;
	historyPage: number;
};
export type RecallMetrics = {
	opens: number;
	visitors: number;
	learners: number;
	sessions: number;
	seconds: number;
	reveals: number;
	interactions: number;
};
export type RecallDailyRow = RecallMetrics & { day: string };
export type RecallDeckRow = RecallMetrics & {
	deckId: string;
	title: string;
	courseId: string;
	courseName: string;
	cardCount: number;
	isUnused: boolean;
};
export type RecallClassRow = RecallMetrics & {
	classId: string;
	className: string;
	courseId: string;
	courseName: string;
	studentCount: number | null;
	isDirect: boolean;
};
export type RecallCourseRow = RecallMetrics & {
	courseId: string;
	courseName: string;
	deckCount: number;
};
export type RecallVisitorRow = {
	publicId: string;
	firstSeenAt: string;
	lastSeenAt: string;
	days: number;
	sessions: number;
	seconds: number;
	reveals: number;
	deckCount: number;
	engaged: boolean;
};
export type RecallHistoryRow = {
	sessionId: string;
	startedAt: string;
	lastActivityAt: string;
	engaged: boolean;
	seconds: number;
	decks: string[];
	classes: string[];
};
export type RecallFrequencyDistribution = {
	oneDay: number;
	twoToThreeDays: number;
	fourPlusDays: number;
};
export type RecallArenaCardStat = {
	cardId: string | null;
	question: string;
	deckId: string | null;
	deckTitle: string;
	courseName: string;
	totalTurns: number;
	passCount: number;
	failCount: number;
	skipCount: number;
	failRate: number;
	selfStudyOpens: number;
	selfStudyReveals: number;
};
export type RecallArenaSummary = {
	daysPlayed: number;
	totalTurns: number;
	passCount: number;
	failCount: number;
	skipCount: number;
	avgAward: number | null;
	hardCards: RecallArenaCardStat[];
};
export type RecallReport = {
	today: string;
	filters: RecallReportFilters;
	previousRange: { start: string; end: string };
	totals: RecallMetrics & {
		returning: number;
		multiDayLearners: number;
		sessionsPerLearner: number;
		avgSecondsPerLearner: number;
		avgSecondsPerSession: number;
		avgRevealsPerSession: number;
	};
	previousTotals: RecallMetrics;
	daily: RecallDailyRow[];
	decks: RecallDeckRow[];
	classes: RecallClassRow[];
	courses: RecallCourseRow[];
	frequency: RecallFrequencyDistribution;
	rhythm: AnalyticsRhythm;
	arena: RecallArenaSummary;
	visitors: RecallVisitorRow[];
	visitorCount: number;
	history: RecallHistoryRow[];
	historyCount: number;
	selectedVisitor: RecallVisitorRow | null;
	options: {
		courses: { id: string; name: string }[];
		classes: { id: string; name: string; courseId: string }[];
		decks: { id: string; name: string; courseId: string }[];
	};
};
