import { compareNaturalText } from '@/lib/naturalSort';

function normalizeNumberSpacing(title: string) {
	return title.replace(/(\p{L})\s+(?=\d)/gu, '$1');
}

export function compareRecallDeckTitles(left: string, right: string) {
	return compareNaturalText(normalizeNumberSpacing(left), normalizeNumberSpacing(right));
}

/**
 * Course order for a list of lessons: the place set by hand, then the lesson
 * number ("Bài 2" before "Bài 10"), then the title.
 */
export function compareRecallDecksInCourse(
	left: { position: number; lessonLabel: string; title: string },
	right: { position: number; lessonLabel: string; title: string },
) {
	const byLabel =
		left.lessonLabel && right.lessonLabel
			? compareRecallDeckTitles(left.lessonLabel, right.lessonLabel)
			: 0;
	return (
		left.position - right.position || byLabel || compareRecallDeckTitles(left.title, right.title)
	);
}
