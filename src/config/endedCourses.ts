/**
 * Self-paced courses under /khoa-hoc that have ended, by slug: their pages show a goodbye.
 * To bring one back, remove it from the list. Teaching courses (classes, Active Recall) are
 * ended with the button on the course page instead (`TeachingCourse.endedAt`).
 */
export const ENDED_LEARN_COURSE_SLUGS = ['itm', 'hrm'] as const;

export const ENDED_COURSE_TITLE = 'Tạm biệt và hẹn gặp lại';

export function isEndedLearnCourse(slug: string | null | undefined): boolean {
	if (!slug) return false;
	return (ENDED_LEARN_COURSE_SLUGS as readonly string[]).includes(slug.toLowerCase());
}
