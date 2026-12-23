import { compareNaturalText } from '@/lib/naturalSort';

function normalizeNumberSpacing(title: string) {
	return title.replace(/(\p{L})\s+(?=\d)/gu, '$1');
}

export function compareRecallDeckTitles(left: string, right: string) {
	return compareNaturalText(normalizeNumberSpacing(left), normalizeNumberSpacing(right));
}

/**
 * Course order for a list of lessons: the place set by hand, then the lesson
 * number ("Bài 2" before "Bài 10"), then the title. A deck without a lesson
 * number is placed by its title, so every pair compares on the same keys and
 * the order never depends on how the list arrived.
 */
export function compareRecallDecksInCourse(
	left: { position: number; lessonLabel: string; title: string },
	right: { position: number; lessonLabel: string; title: string },
) {
	return (
		left.position - right.position ||
		compareRecallDeckTitles(left.lessonLabel || left.title, right.lessonLabel || right.title) ||
		compareRecallDeckTitles(left.title, right.title)
	);
}
