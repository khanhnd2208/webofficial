import { describe, expect, it } from 'vitest';

import { buildAllCoursesInsights, buildCourseInsights, classifySectionPace } from './studyInsights';
import { parseLearnAnalyticsRange } from './studyReportTime';

describe('learn analytics insights and date range', () => {
	it('parses preset days and custom ranges with matching previous periods', () => {
		const now = new Date('2026-11-29T05:00:00Z'); // 2026-11-29 12:00 VN
		const preset = parseLearnAnalyticsRange({ days: '7' }, now);
		expect(preset.startIso).toBe('2026-11-23');
		expect(preset.endIso).toBe('2026-11-29');
		expect(preset.prevStartIso).toBe('2026-11-16');
		expect(preset.prevEndIso).toBe('2026-11-22');
		expect(preset.presetDays).toBe(7);

		const custom = parseLearnAnalyticsRange({ start: '2026-11-01', end: '2026-11-10' }, now);
		expect(custom.spanDays).toBe(10);
		expect(custom.prevStartIso).toBe('2026-10-22');
		expect(custom.prevEndIso).toBe('2026-10-31');
		expect(custom.presetDays).toBeNull();
	});

	it('classifies section reading pace relative to estimated minutes', () => {
		expect(classifySectionPace(0, 0, 10)).toBe('unused');
		expect(classifySectionPace(5, 120, 10)).toBe('fast'); // 2m vs 10m
		expect(classifySectionPace(5, 600, 10)).toBe('normal'); // 10m vs 10m
		expect(classifySectionPace(5, 1200, 10)).toBe('slow'); // 20m vs 10m
	});

	it('flags curriculum drop-offs, pace anomalies, and low activation', () => {
		const insights = buildCourseInsights({
			visitors: 10,
			activeLearners: 4,
			discussionSectionCount: 2,
			discussionLearners: 1,
			dormantCount: 2,
			sections: [
				{
					sectionId: 's1',
					lessonTitle: 'Bài 1',
					title: 'Giới thiệu',
					type: 'READING',
					estimatedMinutes: 10,
					learners: 10,
					seconds: 6000,
					avgSeconds: 600,
					completedCount: 8,
					pace: 'normal',
				},
				{
					sectionId: 's2',
					lessonTitle: 'Bài 2',
					title: 'Phân tích công việc',
					type: 'READING',
					estimatedMinutes: 15,
					learners: 4,
					seconds: 480,
					avgSeconds: 120,
					completedCount: 2,
					pace: 'fast',
				},
			],
		});
		expect(insights.map((i) => i.id)).toEqual([
			'curriculum-dropoff',
			'pace-fast',
			'low-activation',
		]);
		expect(insights[0]?.title).toContain('Rơi 60%');
	});

	it('highlights leading course and idle published courses in overview mode', () => {
		const insights = buildAllCoursesInsights({
			visitors: 12,
			activeLearners: 10,
			courses: [
				{ slug: 'hrm', title: 'HRM', status: 'PUBLISHED', activeLearners: 10, totalSeconds: 3600 },
				{ slug: 'itm', title: 'ITM', status: 'PUBLISHED', activeLearners: 0, totalSeconds: 0 },
			],
		});
		expect(insights.map((i) => i.id)).toEqual(['top-course', 'idle-courses']);
	});
});
