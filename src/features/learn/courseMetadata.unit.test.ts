import { describe, expect, it } from 'vitest';

import { buildLearnCourseDescription, buildLearnCourseMetadata } from './courseMetadata';
import type { LearnCourseOutline } from './types';

function makeCourse(overrides: Partial<LearnCourseOutline> = {}): LearnCourseOutline {
	return {
		id: 'c1',
		slug: 'itm',
		title: 'Introduction to Management',
		subtitle: 'Nền tảng quản trị tổ chức qua tình huống thực tế.',
		description: 'Mô tả chi tiết khóa học quản trị dành cho sinh viên năm nhất.',
		category: 'Quản trị',
		level: 'BASIC',
		status: 'PUBLISHED',
		thumbnailUrl: '/uploads/itm-cover.webp',
		updatedAt: '2026-11-01T00:00:00.000Z',
		lessons: [
			{
				id: 'l1',
				title: 'Bài 1 — Quản trị là gì?',
				description: '',
				sections: [{ id: 's1', title: 'Khái niệm cốt lõi', type: 'READING', minutes: 6 }],
			},
		],
		...overrides,
	};
}

describe('buildLearnCourseMetadata', () => {
	it('builds course-specific description, canonical, OpenGraph and allows indexing for published overviews', () => {
		const meta = buildLearnCourseMetadata(makeCourse());
		expect(meta.title).toBe('Introduction to Management');
		expect(meta.description).toBe('Nền tảng quản trị tổ chức qua tình huống thực tế.');
		expect(meta.robots).toEqual({ index: true, follow: true });
		expect(meta.alternates?.canonical).toContain('/khoa-hoc/itm');
		expect(meta.openGraph?.title).toBe('Introduction to Management');
		expect(meta.openGraph?.description).toBe('Nền tảng quản trị tổ chức qua tình huống thực tế.');
		expect(meta.openGraph?.images).toEqual([
			{
				url: expect.stringContaining('/uploads/itm-cover.webp'),
				alt: 'Introduction to Management',
			},
		]);
	});

	it('falls back to truncated description or generated summary and default OG image', () => {
		const longDescription = `${'Quản trị hiện đại gắn liền với con người và quyết định. '.repeat(6)}`;
		const fromLong = buildLearnCourseDescription(
			makeCourse({ subtitle: '  ', description: longDescription }),
		);
		expect(fromLong.length).toBeLessThanOrEqual(155);
		expect(fromLong.endsWith('…')).toBe(true);

		const meta = buildLearnCourseMetadata(
			makeCourse({ subtitle: '', description: '', thumbnailUrl: null }),
		);
		expect(meta.description).toBe('Khóa học Introduction to Management (1 bài) cùng Duy Khánh.');
		expect(meta.openGraph?.images).toEqual([
			{
				url: expect.stringContaining('/khoa-hoc/opengraph-image'),
				alt: 'Introduction to Management',
			},
		]);
	});

	it('marks draft courses, reader sections, and missing courses as noindex', () => {
		expect(buildLearnCourseMetadata(makeCourse({ status: 'DRAFT' })).robots).toEqual({
			index: false,
			follow: false,
		});

		const readerMeta = buildLearnCourseMetadata(makeCourse(), 's1');
		expect(readerMeta.title).toBe('Khái niệm cốt lõi — Introduction to Management');
		expect(readerMeta.robots).toEqual({ index: false, follow: false });

		expect(buildLearnCourseMetadata(null)).toEqual({
			title: 'Khóa học',
			robots: { index: false, follow: false },
		});
	});
});
