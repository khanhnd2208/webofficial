import { describe, expect, it } from 'vitest';

import type { RecallReport } from './contracts';
import { buildRecallInsights } from './insights';

function baseReport(): RecallReport {
	const empty = {
		opens: 0,
		visitors: 0,
		learners: 0,
		sessions: 0,
		seconds: 0,
		reveals: 0,
		interactions: 0,
	};
	return {
		today: '2026-11-29',
		filters: {
			start: '2026-11-01',
			end: '2026-11-29',
			course: '',
			class: '',
			deck: '',
			visitor: '',
			page: 1,
			historyPage: 1,
		},
		previousRange: { start: '2026-10-03', end: '2026-10-31' },
		totals: {
			...empty,
			visitors: 10,
			learners: 3,
			returning: 1,
			multiDayLearners: 1,
			sessionsPerLearner: 1,
			avgSecondsPerLearner: 60,
			avgSecondsPerSession: 60,
			avgRevealsPerSession: 4,
		},
		previousTotals: empty,
		daily: [],
		decks: [
			{
				...empty,
				deckId: 'd1',
				title: 'Chương 1',
				courseId: 'c1',
				courseName: 'HRM',
				cardCount: 15,
				isUnused: true,
			},
		],
		classes: [
			{
				...empty,
				classId: 'cls1',
				className: 'HRM-01',
				courseId: 'c1',
				courseName: 'HRM',
				studentCount: 40,
				learners: 4,
				isDirect: false,
			},
		],
		courses: [],
		frequency: { oneDay: 2, twoToThreeDays: 1, fourPlusDays: 0 },
		rhythm: { weekdays: [0, 0, 0, 0, 0, 0, 0], slots: [0, 0, 0, 0, 0], total: 0 },
		arena: {
			daysPlayed: 1,
			totalTurns: 5,
			passCount: 2,
			failCount: 3,
			skipCount: 0,
			avgAward: 1,
			hardCards: [
				{
					cardId: 'card1',
					question: 'Phân biệt tuyển mộ và tuyển chọn?',
					deckId: 'd1',
					deckTitle: 'Chương 1',
					courseName: 'HRM',
					totalTurns: 4,
					passCount: 1,
					failCount: 3,
					skipCount: 0,
					failRate: 75,
					selfStudyOpens: 0,
					selfStudyReveals: 0,
				},
			],
		},
		visitors: [],
		visitorCount: 0,
		history: [],
		historyCount: 0,
		selectedVisitor: null,
		options: { courses: [], classes: [], decks: [] },
	};
}

describe('Recall analytics insights', () => {
	it('surfaces low class coverage, unused published decks, and hardest Arena cards', () => {
		const insights = buildRecallInsights(baseReport());
		expect(insights.map((item) => item.id)).toEqual([
			'low-class-coverage',
			'unused-decks',
			'arena-hard-card',
		]);
		expect(insights[0]?.title).toContain('10%');
		expect(insights[2]?.title).toContain('75%');
	});
});
