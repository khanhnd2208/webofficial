import { describe, expect, it } from 'vitest';

import { isEndedLearnCourse, isEndedTeachingCourse } from '../endedCourses';

describe('ended courses', () => {
	it('matches ITM and HRM inside a teaching course code', () => {
		expect(isEndedTeachingCourse('61MGT2ITM')).toBe(true);
		expect(isEndedTeachingCourse('HRM101')).toBe(true);
		expect(isEndedTeachingCourse('61mgt3hrm')).toBe(true);
		expect(isEndedTeachingCourse('61MGT2MKT')).toBe(false);
		expect(isEndedTeachingCourse('')).toBe(false);
		expect(isEndedTeachingCourse(null)).toBe(false);
	});

	it('matches the itm and hrm self-paced courses by slug', () => {
		expect(isEndedLearnCourse('itm')).toBe(true);
		expect(isEndedLearnCourse('HRM')).toBe(true);
		expect(isEndedLearnCourse('itm-2')).toBe(false);
		expect(isEndedLearnCourse(undefined)).toBe(false);
	});
});
