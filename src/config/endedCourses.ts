/**
 * Courses that have ended. Learners who open any of their links (course, class page, Active
 * Recall, Test yourself, Case Study) see a goodbye instead; lecturer letters stay readable. The
 * lecturer's own tools (Studio, teaching workspace) are not affected.
 *
 * To bring a course back, remove it from these lists.
 */

/** Teaching courses (classes and Active Recall), matched case-insensitively inside `courseCode`, e.g. `61MGT2ITM`. */
export const ENDED_TEACHING_COURSE_CODES = ['ITM', 'HRM'] as const;

/** Self-paced courses under /khoa-hoc, by slug. */
export const ENDED_LEARN_COURSE_SLUGS = ['itm', 'hrm'] as const;

export const ENDED_COURSE_TITLE = 'Tạm biệt và hẹn gặp lại';

export function isEndedTeachingCourse(courseCode: string | null | undefined): boolean {
	if (!courseCode) return false;
	const code = courseCode.toUpperCase();
	return ENDED_TEACHING_COURSE_CODES.some((marker) => code.includes(marker));
}

export function isEndedLearnCourse(slug: string | null | undefined): boolean {
	if (!slug) return false;
	return (ENDED_LEARN_COURSE_SLUGS as readonly string[]).includes(slug.toLowerCase());
}
