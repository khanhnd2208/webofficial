/** What the Học tập spread of the notebook prints for a signed-in learner. */
export interface LearnerShelf {
	/** Given name, for the greeting; empty when the account has none. */
	name: string;
	/** Admins also get the way to their teaching classes and course list. */
	isAdmin: boolean;
	/** The course to go on with: touched last and not finished. */
	resume: { title: string; href: string } | null;
	courses: ShelfCourse[];
}

export interface ShelfCourse {
	slug: string;
	title: string;
	lessonCount: number;
	/** 0 when not started, 100 when finished. */
	percent: number;
	draft: boolean;
}
