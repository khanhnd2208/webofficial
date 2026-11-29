import type { Metadata } from 'next';

import { routes } from '@/config/routes';
import { SITE_NAME, absoluteUrl } from '@/config/site';

import { learnCourseThumbnailSrc } from './thumbnail';
import type { LearnCourseOutline } from './types';

const MAX_DESCRIPTION_LENGTH = 155;

function cleanText(value: string): string {
	return value.replace(/\s+/g, ' ').trim();
}

function truncateDescription(value: string, maxLength = MAX_DESCRIPTION_LENGTH): string {
	const cleaned = cleanText(value);
	if (cleaned.length <= maxLength) return cleaned;
	const slice = cleaned.slice(0, maxLength - 1);
	const boundary = slice.lastIndexOf(' ');
	const shortened = boundary > maxLength * 0.6 ? slice.slice(0, boundary) : slice;
	return `${shortened.replace(/[.,;:–—-]+$/, '').trim()}…`;
}

export function buildLearnCourseDescription(course: LearnCourseOutline): string {
	const raw = cleanText(course.subtitle) || cleanText(course.description);
	if (raw) return truncateDescription(raw);
	const lessonCount = course.lessons.length;
	const detail = lessonCount > 0 ? ` (${lessonCount} bài)` : '';
	return `Khóa học ${course.title}${detail} cùng ${SITE_NAME}.`;
}

export function buildLearnCourseMetadata(
	course: LearnCourseOutline | null,
	requestedSectionId?: string,
): Metadata {
	if (!course) {
		return {
			title: 'Khóa học',
			robots: { index: false, follow: false },
		};
	}

	const description = buildLearnCourseDescription(course);
	const canonical = absoluteUrl(routes.learnCourse(course.slug));
	const thumb = learnCourseThumbnailSrc(course.thumbnailUrl);
	const ogImage = absoluteUrl(thumb ?? `${routes.learnCourses}/opengraph-image`);

	if (requestedSectionId) {
		const section = course.lessons
			.flatMap((lesson) => lesson.sections)
			.find((item) => item.id === requestedSectionId);
		return {
			title: section ? `${section.title} — ${course.title}` : course.title,
			description,
			robots: { index: false, follow: false },
		};
	}

	const isPublished = course.status === 'PUBLISHED';

	return {
		title: course.title,
		description,
		alternates: { canonical },
		robots: isPublished ? { index: true, follow: true } : { index: false, follow: false },
		openGraph: {
			title: course.title,
			description,
			url: canonical,
			siteName: SITE_NAME,
			locale: 'vi_VN',
			type: 'website',
			images: [{ url: ogImage, alt: course.title }],
		},
		twitter: {
			card: 'summary_large_image',
			title: course.title,
			description,
			images: [ogImage],
		},
	};
}
