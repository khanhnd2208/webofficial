import { routes } from '@/config/routes';
import type { LearnerShelf } from '@/types/learnerShelf';

import { percentOf } from './progress';
import { listLearnCourses, type LearnViewer } from './service';
import type { LearnCourseListItem } from './types';

/** The course this learner touched last that still has an unfinished section. */
export function pickResumeCourse(courses: LearnCourseListItem[]): LearnCourseListItem | null {
	return (
		courses
			.filter((course) => course.lastActivityAt && course.nextSectionId)
			.sort((a, b) => (b.lastActivityAt ?? '').localeCompare(a.lastActivityAt ?? ''))[0] ?? null
	);
}

/** A learner's courses as the notebook prints them: started ones first, then the usual order. */
export function toLearnerShelf(
	courses: LearnCourseListItem[],
	viewer: Pick<LearnViewer, 'isAdmin'>,
	fullName: string | null | undefined,
): LearnerShelf {
	const resume = pickResumeCourse(courses);
	const inProgress = (course: LearnCourseListItem) => Boolean(course.lastActivityAt);
	return {
		// Vietnamese names end with the given name.
		name: fullName?.trim().split(/\s+/).at(-1) ?? '',
		isAdmin: viewer.isAdmin,
		resume: resume
			? { title: resume.title, href: routes.learnCourse(resume.slug, resume.nextSectionId) }
			: null,
		courses: [...courses]
			.sort((a, b) => Number(inProgress(b)) - Number(inProgress(a)))
			.map((course) => ({
				slug: course.slug,
				title: course.title,
				lessonCount: course.lessonCount,
				percent: percentOf(course.completedCount, course.sectionCount),
				draft: course.status !== 'PUBLISHED',
			})),
	};
}

export async function getLearnerShelf(viewer: LearnViewer, fullName: string | null | undefined) {
	return toLearnerShelf(await listLearnCourses(viewer), viewer, fullName);
}
