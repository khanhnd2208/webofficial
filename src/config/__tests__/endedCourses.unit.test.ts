import { describe, expect, it } from 'vitest';

import { isEndedLearnCourse } from '../endedCourses';

describe('ended courses', () => {
	it('matches the itm and hrm self-paced courses by slug', () => {
		expect(isEndedLearnCourse('itm')).toBe(true);
		expect(isEndedLearnCourse('HRM')).toBe(true);
		expect(isEndedLearnCourse('itm-2')).toBe(false);
		expect(isEndedLearnCourse(undefined)).toBe(false);
	});
});
