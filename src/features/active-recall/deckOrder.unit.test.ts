import { describe, expect, it } from 'vitest';

import { compareRecallDecksInCourse } from './deckOrder';

const deck = (title: string, lessonLabel = '', position = 0) => ({ title, lessonLabel, position });
const titles = (decks: ReturnType<typeof deck>[]) =>
	[...decks].sort(compareRecallDecksInCourse).map((item) => item.title);

describe('compareRecallDecksInCourse', () => {
	it('follows the lesson number, not the alphabet of the titles', () => {
		expect(
			titles([
				deck('Analyzing work', 'Bài 4'),
				deck('Legal environment', 'Bài 10'),
				deck('Managing people', 'Bài 1'),
			]),
		).toEqual(['Managing people', 'Analyzing work', 'Legal environment']);
	});

	it('lets a place set by hand win over the lesson number', () => {
		expect(titles([deck('A', 'Bài 1', 2), deck('B', 'Bài 2', 1)])).toEqual(['B', 'A']);
	});

	it('falls back to the title when a deck has no lesson number', () => {
		expect(titles([deck('Bài 10'), deck('Bài 2', 'Ôn tập')])).toEqual(['Bài 2', 'Bài 10']);
	});
});
