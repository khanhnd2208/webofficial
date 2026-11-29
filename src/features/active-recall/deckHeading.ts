const LESSON_PATTERN =
	/^(?:(.+?)\s*[-–—:|·]\s*)?(?:lecture|lesson|lec|bài|chương|chapter|unit|week|tuần)\s*0*(\d+)\s*(?:[-–—:.|·]\s*)?(.*)$/i;

export type DeckHeading = {
	/** Lesson number as text ("1", "12"), or null when neither title nor label has one. */
	number: string | null;
	/** Title without the course prefix and "Lesson N", or the full title if nothing follows the number. */
	title: string;
};

/**
 * "HRM - Lesson 3 - Planning for and Recruiting" becomes { number: "3", title:
 * "Planning for and Recruiting" }, so a list shows the number once in its own
 * column instead of repeating "HRM - Lesson" on every row. Titles with only a
 * course/lesson label ("ITM - Lec 5", "Lecture 5") keep their readable title
 * while still exposing the lesson number for the badge.
 */
export function parseDeckHeading(title: string, lessonLabel = ''): DeckHeading {
	const clean = title.trim();
	const match = LESSON_PATTERN.exec(clean);
	if (match) {
		const number = match[2] ?? null;
		const topic = match[3]?.trim();
		return { number, title: topic || clean };
	}
	const labelNumber = /(\d+)/.exec(lessonLabel)?.[1] ?? null;
	return { number: labelNumber, title: clean };
}
