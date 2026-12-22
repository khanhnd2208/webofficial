import type { LearningExperienceChoice } from '../types';

/** The one set of names for the two learning styles, on every screen. */
export const LEARNING_EXPERIENCE_NAME = {
	CHALLENGE: 'Teach you a lesson',
	SUPPORT: 'Prince / Princess treatment',
} as const satisfies Record<LearningExperienceChoice, string>;

/** For badges, tags and selects where the full name does not fit. */
export const LEARNING_EXPERIENCE_SHORT_NAME = {
	CHALLENGE: 'TYAL',
	SUPPORT: 'Prince/Princess',
} as const satisfies Record<LearningExperienceChoice, string>;
