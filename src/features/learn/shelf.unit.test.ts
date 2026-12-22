import { describe, expect, it } from 'vitest';

import { pickResumeCourse, toLearnerShelf } from './shelf';
import type { LearnCourseListItem } from './types';

const course = (slug: string, over: Partial<LearnCourseListItem> = {}) =>
	({
		slug,
		title: slug.toUpperCase(),
		status: 'PUBLISHED',
		lessonCount: 3,
		sectionCount: 4,
		completedCount: 0,
		lastActivityAt: null,
		nextSectionId: 'first',
		...over,
	}) as LearnCourseListItem;

const started = course('started', {
	completedCount: 1,
	lastActivityAt: '2026-12-01T00:00:00.000Z',
	nextSectionId: 's2',
});
const finished = course('finished', {
	completedCount: 4,
	lastActivityAt: '2026-12-20T00:00:00.000Z',
	nextSectionId: null,
});

describe('learner shelf', () => {
	it('resumes the last course that still has something to read', () => {
		expect(pickResumeCourse([course('new'), finished, started])).toBe(started);
		expect(pickResumeCourse([course('new'), finished])).toBeNull();
	});

	it('greets by given name and lists started courses first', () => {
		const shelf = toLearnerShelf(
			[course('new', { status: 'DRAFT' }), started],
			{ isAdmin: true },
			' Nguyễn Thị Lan ',
		);
		expect(shelf.name).toBe('Lan');
		expect(shelf.resume).toEqual({ title: 'STARTED', href: '/khoa-hoc/started?s=s2' });
		expect(shelf.courses.map(({ slug, percent, draft }) => [slug, percent, draft])).toEqual([
			['started', 25, false],
			['new', 0, true],
		]);
		expect(toLearnerShelf([], { isAdmin: false }, null)).toMatchObject({ name: '', resume: null });
	});
});
