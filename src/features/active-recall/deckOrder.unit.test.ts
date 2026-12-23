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

	it('places a deck without a lesson number by its title', () => {
		expect(titles([deck('Bài 10'), deck('Mở đầu', 'Bài 11'), deck('Bài 2')])).toEqual([
			'Bài 2',
			'Bài 10',
			'Mở đầu',
		]);
	});

	it('gives one order however the list arrives when only some decks have a number', () => {
		const [a, b, c] = [deck('Z', 'Bài 1'), deck('A', 'Bài 2'), deck('M')];
		for (const list of [
			[a, b, c],
			[a, c, b],
			[b, a, c],
			[b, c, a],
			[c, a, b],
			[c, b, a],
		]) {
			expect(titles(list)).toEqual(['Z', 'A', 'M']);
		}
	});
});
