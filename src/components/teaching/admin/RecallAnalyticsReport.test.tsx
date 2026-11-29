import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RecallReport } from '@/features/active-recall/analytics/contracts';
import { RecallAnalyticsReport } from './RecallAnalyticsReport';

vi.mock('next/navigation', () => ({
	useRouter: () => ({ push: vi.fn() }),
}));

afterEach(cleanup);

const baseMetrics = {
	opens: 3,
	visitors: 2,
	learners: 1,
	sessions: 2,
	seconds: 120,
	reveals: 6,
	interactions: 10,
};

const report: RecallReport = {
	today: '2026-10-03',
	filters: {
		start: '2026-10-01',
		end: '2026-10-03',
		course: 'course',
		class: 'direct',
		deck: '',
		visitor: '',
		page: 1,
		historyPage: 1,
	},
	previousRange: { start: '2026-09-28', end: '2026-09-30' },
	totals: {
		...baseMetrics,
		returning: 1,
		multiDayLearners: 1,
		sessionsPerLearner: 2,
		avgSecondsPerLearner: 120,
		avgSecondsPerSession: 60,
		avgRevealsPerSession: 3,
	},
	previousTotals: {
		opens: 1,
		visitors: 1,
		learners: 1,
		sessions: 1,
		seconds: 60,
		reveals: 2,
		interactions: 4,
	},
	daily: [
		{
			...baseMetrics,
			day: '2026-10-01',
			opens: 0,
			visitors: 0,
			learners: 0,
			sessions: 0,
			seconds: 0,
			reveals: 0,
			interactions: 0,
		},
		{
			...baseMetrics,
			day: '2026-10-02',
			opens: 1,
			visitors: 1,
			learners: 1,
			sessions: 1,
			seconds: 60,
			reveals: 3,
			interactions: 5,
		},
		{
			...baseMetrics,
			day: '2026-10-03',
			opens: 2,
			visitors: 1,
			learners: 1,
			sessions: 1,
			seconds: 60,
			reveals: 3,
			interactions: 5,
		},
	],
	decks: [
		{
			...baseMetrics,
			deckId: 'd1',
			title: 'Deck A',
			courseId: 'course',
			courseName: 'HRM',
			cardCount: 10,
			isUnused: false,
		},
		{
			opens: 0,
			visitors: 0,
			learners: 0,
			sessions: 0,
			seconds: 0,
			reveals: 0,
			interactions: 0,
			deckId: 'd2',
			title: 'Deck Chưa Học',
			courseId: 'course',
			courseName: 'HRM',
			cardCount: 12,
			isUnused: true,
		},
	],
	classes: [
		{
			...baseMetrics,
			classId: '',
			className: 'Không qua link lớp',
			courseId: 'course',
			courseName: 'HRM',
			studentCount: null,
			isDirect: true,
		},
	],
	courses: [
		{
			...baseMetrics,
			courseId: 'course',
			courseName: 'HRM',
			deckCount: 2,
		},
	],
	frequency: { oneDay: 0, twoToThreeDays: 1, fourPlusDays: 0 },
	rhythm: { weekdays: [0, 0, 0, 1, 1, 0, 0], slots: [0, 0, 1, 1, 0], total: 2 },
	arena: {
		daysPlayed: 1,
		totalTurns: 3,
		passCount: 1,
		failCount: 2,
		skipCount: 0,
		avgAward: 1,
		hardCards: [
			{
				cardId: 'c1',
				question: 'Câu hỏi khó nhất?',
				deckId: 'd1',
				deckTitle: 'Deck A',
				courseName: 'HRM',
				totalTurns: 3,
				passCount: 1,
				failCount: 2,
				skipCount: 0,
				failRate: 67,
				selfStudyOpens: 3,
				selfStudyReveals: 6,
			},
		],
	},
	visitors: [
		{
			publicId: '12345678-abcd',
			firstSeenAt: '2026-10-01T10:00:00Z',
			lastSeenAt: '2026-10-03T10:00:00Z',
			days: 2,
			sessions: 2,
			seconds: 120,
			reveals: 6,
			deckCount: 1,
			engaged: true,
		},
	],
	visitorCount: 26,
	history: [],
	historyCount: 0,
	selectedVisitor: null,
	options: {
		courses: [{ id: 'course', name: 'HRM' }],
		classes: [],
		decks: [{ id: 'd1', name: 'Deck A', courseId: 'course' }],
	},
};

describe('Recall report', () => {
	it('shows filters, tabs, decks depth, Arena tab, and preserves filters on visitor links', async () => {
		const user = userEvent.setup();
		render(<RecallAnalyticsReport report={report} />);

		expect(screen.getByRole('heading', { name: 'Thống kê Active Recall' })).toBeVisible();
		expect(screen.getByLabelText('Môn học')).toHaveValue('course');
		expect(screen.getByLabelText('Nguồn lớp')).toHaveValue('direct');
		expect(screen.getByRole('img', { name: /Xu hướng ôn tập Active Recall/ })).toBeVisible();

		await user.click(screen.getByRole('tab', { name: /Bộ thẻ/ }));
		expect(screen.getAllByText('Deck A').length).toBeGreaterThanOrEqual(2);
		expect(screen.getByText('Deck Chưa Học')).toBeVisible();
		expect(screen.getByText('Chưa có lượt')).toBeVisible();

		await user.click(screen.getByRole('tab', { name: /Kiểm tra bài cũ/ }));
		expect(screen.getByText('Câu hỏi khó nhất?')).toBeVisible();
		expect(screen.getAllByText('67%').length).toBeGreaterThanOrEqual(2);

		await user.click(screen.getByRole('tab', { name: /Khách ẩn danh/ }));
		const link = screen.getByRole('link', { name: 'Khách 12345678' });
		expect(link.getAttribute('href')).toContain('/admin/recall-analytics');
		expect(link.getAttribute('href')).toContain('course=course');
		expect(link.getAttribute('href')).toContain('class=direct');
		expect(link.getAttribute('href')).toContain('visitor=12345678-abcd');
		expect(screen.getByRole('link', { name: 'Tiếp →' }).getAttribute('href')).toContain('page=2');
	});

	it('provides clean zero state and slide-over visitor history drawer', () => {
		render(
			<RecallAnalyticsReport
				report={{
					...report,
					filters: { ...report.filters, visitor: '12345678-abcd' },
					totals: { ...report.totals, visitors: 0, learners: 0, sessions: 0, opens: 0 },
					arena: { ...report.arena, totalTurns: 0, hardCards: [] },
					history: [
						{
							sessionId: 'a',
							startedAt: '2026-10-03T10:00:00Z',
							lastActivityAt: '2026-10-03T10:10:00Z',
							engaged: true,
							seconds: 120,
							decks: ['Deck A'],
							classes: ['Không qua link lớp'],
						},
					],
					historyCount: 1,
				}}
			/>,
		);
		expect(screen.getByRole('status')).toHaveTextContent('Chưa có lượt sử dụng');
		expect(screen.getByRole('dialog', { name: 'Lịch sử Khách 12345678' })).toBeVisible();
		expect(screen.getByText('Bộ thẻ: Deck A')).toBeVisible();
	});
});
