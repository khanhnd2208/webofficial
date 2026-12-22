import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Page from './page';

const { auth, courses, report, overviewReport, learnerReport } = vi.hoisted(() => ({
	auth: vi.fn(),
	courses: vi.fn(),
	report: vi.fn(),
	overviewReport: vi.fn(),
	learnerReport: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({ auth }));
vi.mock('@/lib/prisma', () => ({ prisma: { learnCourse: { findMany: courses } } }));
vi.mock('@/features/learn', async (importOriginal) => {
	const actual = await importOriginal<typeof import('@/features/learn')>();
	return {
		...actual,
		getLearnStudyReport: report,
		getLearnOverviewReport: overviewReport,
		getLearnStudyLearnerReport: learnerReport,
	};
});
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('next/navigation', () => ({
	redirect: (url: string) => {
		throw new Error('redirect:' + url);
	},
	useRouter: () => ({ push: vi.fn() }),
}));

const sampleRange = {
	startIso: '2026-09-27',
	endIso: '2026-10-03',
	spanDays: 7,
	presetDays: 7,
	prevStartIso: '2026-09-20',
	prevEndIso: '2026-09-26',
};

const emptyRhythm = {
	weekdays: [0, 0, 0, 0, 0, 0, 0],
	slots: [0, 0, 0, 0, 0],
	total: 0,
};

describe('admin course analytics', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		learnerReport.mockResolvedValue(null);
		auth.mockResolvedValue({ user: { role: 'admin' } });
		courses.mockResolvedValue([
			{ id: 'hrm-id', slug: 'hrm', title: 'HRM' },
			{ id: 'itm-id', slug: 'itm', title: 'ITM — Nhập môn quản trị' },
		]);
		overviewReport.mockResolvedValue({
			range: sampleRange,
			trackingSince: null,
			totals: {
				visitors: 5,
				visits: 7,
				activeLearners: 4,
				totalSeconds: 1200,
				averageSecondsPerActiveLearner: 300,
				completionsInPeriod: 3,
				returningLearners: 1,
				multiDayLearners: 2,
				discussionLearners: 1,
				publishedCourseCount: 2,
			},
			previousTotals: {
				visitors: 2,
				visits: 2,
				activeLearners: 2,
				totalSeconds: 600,
				completionsInPeriod: 1,
			},
			daily: [{ day: '2026-10-03', seconds: 1200, learners: 4, sessions: 5, averageSeconds: 300 }],
			rhythm: emptyRhythm,
			courses: [
				{
					id: 'hrm-id',
					slug: 'hrm',
					title: 'HRM',
					status: 'PUBLISHED',
					readingSectionCount: 4,
					discussionSectionCount: 2,
					visitors: 5,
					visits: 7,
					activeLearners: 4,
					totalSeconds: 1200,
					avgSecondsPerActiveLearner: 300,
					completionsInPeriod: 3,
					completedCourseLearners: 1,
					discussionLearners: 1,
				},
			],
		});
		report.mockImplementation(async (slug: string) => ({
			course: { id: `${slug}-id`, slug, title: slug.toUpperCase() },
			range: sampleRange,
			days: 7,
			trackingSince: null,
			page: 1,
			totalPages: 1,
			totals: {
				visitors: 0,
				visits: 0,
				activeLearners: 0,
				totalSeconds: 0,
				averageSecondsPerActiveLearner: 0,
				returningLearners: 0,
				multiDayLearners: 0,
				completionsInPeriod: 0,
				completedCourseLearners: 0,
				discussionLearners: 0,
				notesLearners: 0,
				sectionCount: 0,
				discussionSectionCount: 0,
			},
			previousTotals: {
				visitors: 0,
				visits: 0,
				activeLearners: 0,
				totalSeconds: 0,
				completionsInPeriod: 0,
			},
			progressDistribution: {
				notStarted: 0,
				early: 0,
				midway: 0,
				completed: 0,
				totalTrackedLearners: 0,
			},
			rhythm: emptyRhythm,
			daily: [],
			sections: [],
			curriculum: [],
			learners: [],
		}));
	});
	afterEach(cleanup);

	it('defaults to the all-courses overview when multiple courses exist', async () => {
		render(await Page({ searchParams: Promise.resolve({ days: '7' }) }));
		expect(overviewReport).toHaveBeenCalledTimes(1);
		expect(report).not.toHaveBeenCalled();
		expect(screen.getByRole('combobox', { name: 'Khóa học' })).toHaveValue('all');
		expect(screen.getByText('Người học thực tế')).toBeInTheDocument();
		expect(screen.getByRole('tab', { name: /So sánh khóa học/ })).toBeInTheDocument();
	});

	it.each(['hrm', 'itm'])('lets the admin select %s and view its empty report', async (slug) => {
		render(await Page({ searchParams: Promise.resolve({ course: slug, days: '7' }) }));
		expect(report).toHaveBeenCalledWith(slug, expect.objectContaining({ spanDays: 7 }), 1);
		expect(screen.getByRole('combobox', { name: 'Khóa học' })).toHaveValue(slug);
		expect(screen.getByRole('option', { name: 'HRM' })).toBeInTheDocument();
		expect(screen.getByRole('option', { name: 'ITM — Nhập môn quản trị' })).toBeInTheDocument();
		expect(screen.getByText('Chưa có tương tác trong khoảng đã chọn')).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Xem 90 ngày' })).toBeInTheDocument();
	});

	it('disables filtering when no courses exist', async () => {
		courses.mockResolvedValue([]);
		render(await Page({ searchParams: Promise.resolve({}) }));
		expect(screen.getByRole('combobox', { name: 'Khóa học' })).toBeDisabled();
		expect(screen.getAllByText('Chưa có khóa học')).toHaveLength(2);
		expect(report).not.toHaveBeenCalled();
		expect(overviewReport).not.toHaveBeenCalled();
	});

	it('renders trend chart, curriculum funnel tab, and encoded learner drawer links', async () => {
		const user = userEvent.setup();
		const empty = await report('itm');
		report.mockResolvedValue({
			...empty,
			totals: {
				...empty.totals,
				visits: 2,
				visitors: 1,
				activeLearners: 1,
				totalSeconds: 120,
				sectionCount: 2,
			},
			daily: [{ day: '2026-10-03', seconds: 120, learners: 1, sessions: 1, averageSeconds: 120 }],
			curriculum: [
				{
					sectionId: 's1',
					lessonId: 'l1',
					lessonTitle: 'Bài 1',
					lessonIndex: 0,
					title: 'Khái niệm quản trị',
					type: 'READING',
					estimatedMinutes: 10,
					learners: 1,
					seconds: 120,
					avgSeconds: 120,
					completedCount: 1,
					completedInPeriod: 1,
					notesCount: 1,
					pace: 'fast',
				},
			],
			learners: [
				{
					userId: 'student&one',
					name: 'Nguyễn An',
					email: 'an@example.test',
					sessions: 1,
					activeDays: 1,
					seconds: 120,
					completedSections: 1,
					completedInPeriod: 1,
					notesCount: 1,
					sectionCount: 2,
					progressPercent: 50,
					status: 'active',
					lastActivityAt: '2026-10-03T14:00:00Z',
				},
			],
		});
		render(await Page({ searchParams: Promise.resolve({ course: 'itm', days: '7' }) }));
		expect(
			screen.getByRole('heading', { name: 'Thời lượng và số người học theo ngày' }),
		).toBeInTheDocument();

		await user.click(screen.getByRole('tab', { name: /Lộ trình Bài & Mục/ }));
		expect(screen.getByText('Khái niệm quản trị')).toBeInTheDocument();
		expect(screen.getByText('Đọc nhanh')).toBeInTheDocument();

		await user.click(screen.getByRole('tab', { name: /Học viên/ }));
		expect(screen.getByRole('link', { name: 'Nguyễn An' })).toHaveAttribute(
			'href',
			'/admin/learn-analytics?course=itm&days=7&tab=learners&user=student%26one&sessionPage=1',
		);
	});

	it('opens the learner detail drawer and keeps filters in session pagination links', async () => {
		const empty = await report('itm');
		report.mockResolvedValue({
			...empty,
			totals: { ...empty.totals, visits: 1, visitors: 1, activeLearners: 1, totalSeconds: 120 },
			daily: [{ day: '2026-10-03', seconds: 120, learners: 1, sessions: 1, averageSeconds: 120 }],
		});
		learnerReport.mockResolvedValue({
			userId: 'student&one',
			name: 'Nguyễn An',
			email: 'an@example.test',
			totalSeconds: 120,
			activeDays: 1,
			averageSecondsPerActiveDay: 120,
			completedSections: 1,
			sectionCount: 2,
			notesCount: 1,
			lessonProgress: [
				{ lessonId: 'l1', title: 'Bài 1', completedCount: 1, requiredCount: 2, seconds: 120 },
			],
			sessionCount: 21,
			page: 1,
			totalPages: 2,
			daily: [
				{
					day: '2026-10-02',
					seconds: 0,
					sessions: 0,
					sectionCount: 0,
					sections: [],
				},
				{
					day: '2026-10-03',
					seconds: 120,
					sessions: 1,
					sectionCount: 1,
					sections: [{ sectionId: 's1', title: 'Khái niệm quản trị', seconds: 120 }],
				},
			],
			sessions: [
				{
					id: 'visit-1',
					startedAt: '2026-10-03T13:00:00Z',
					lastActivityAt: '2026-10-03T14:00:00Z',
					seconds: 120,
				},
			],
		});
		render(
			await Page({
				searchParams: Promise.resolve({ course: 'itm', days: '7', user: 'student&one' }),
			}),
		);
		expect(learnerReport).toHaveBeenCalledWith(
			'itm',
			expect.objectContaining({ spanDays: 7 }),
			'student&one',
			1,
		);
		expect(
			screen.getByRole('dialog', { name: 'Chi tiết học viên: Nguyễn An' }),
		).toBeInTheDocument();
		expect(screen.getByText('Khái niệm quản trị · 2 phút')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: /Hiện thêm 1 ngày 0 giây/ })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Phiên sau →' })).toHaveAttribute(
			'href',
			'/admin/learn-analytics?course=itm&days=7&user=student%26one&sessionPage=2',
		);
	});

	it('rejects oversized learner input without running a learner query', async () => {
		render(await Page({ searchParams: Promise.resolve({ course: 'itm', user: 'a'.repeat(129) }) }));
		expect(learnerReport).not.toHaveBeenCalled();
	});

	it('does not query reports for a student', async () => {
		auth.mockResolvedValue({ user: { role: 'student' } });
		render(await Page({ searchParams: Promise.resolve({ course: 'hrm', user: 'student' }) }));
		expect(courses).not.toHaveBeenCalled();
		expect(report).not.toHaveBeenCalled();
		expect(overviewReport).not.toHaveBeenCalled();
		expect(learnerReport).not.toHaveBeenCalled();
	});

	it('redirects guests before querying the database', async () => {
		auth.mockResolvedValue(null);
		await expect(Page({ searchParams: Promise.resolve({ user: 'student' }) })).rejects.toThrow(
			'redirect:/dang-nhap',
		);
		expect(courses).not.toHaveBeenCalled();
		expect(report).not.toHaveBeenCalled();
		expect(overviewReport).not.toHaveBeenCalled();
		expect(learnerReport).not.toHaveBeenCalled();
	});
});
