import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { chapterAt, pageNumber } from './notebookAddress';
import { adjacentPage, sheetBetween, type Place } from './pageTurn';

const place = (chapter: Place['chapter'], leaf: Place['leaf'] = 0): Place => ({ chapter, leaf });

function openBook(single: boolean) {
	vi.stubGlobal('matchMedia', () => ({ matches: single }));
	const { container } = render(
		<>
			{(['cover', 'about', 'learning'] as const).map((chapter) => (
				<div key={chapter} data-spread={chapter}>
					<div className="notebook-page" id={`${chapter}-left`} />
					<div className="notebook-page" id={`${chapter}-right`} />
				</div>
			))}
		</>,
	);
	return (at: Place, to: Place) => {
		const sheet = sheetBetween(container, at, to);
		const ids = (pages: readonly HTMLElement[] | null) => pages?.map(({ id }) => id) ?? null;
		return (
			sheet && {
				from: sheet.from,
				front: ids(sheet.front),
				back: ids(sheet.back),
				under: ids(sheet.under),
			}
		);
	};
}

describe('notebook addresses', () => {
	it('knows the three spreads and nothing else', () => {
		expect(['/', '/ve-toi', '/khoa-hoc'].map(chapterAt)).toEqual(['cover', 'about', 'learning']);
		expect(chapterAt('/khoa-hoc/quan-tri')).toBeNull();
		expect(pageNumber('about', 0)).toBe(2);
		expect(pageNumber('learning', 1)).toBe(5);
	});
});

describe('sheetBetween', () => {
	afterEach(() => vi.unstubAllGlobals());

	it('lifts the same sheet forward and back on an open spread', () => {
		const sheet = openBook(false);
		const printed = {
			front: ['cover-right'],
			back: ['learning-left'],
			under: ['cover-left', 'learning-right'],
		};
		expect(sheet(place('cover'), place('learning'))).toEqual({ from: 1, ...printed });
		expect(sheet(place('learning'), place('cover'))).toEqual({ from: -1, ...printed });
		expect(sheet(place('about', 0), place('about', 1))).toBeNull();
	});

	it('turns page by page where only one fits', () => {
		const sheet = openBook(true);
		expect(sheet(place('about', 0), place('about', 1))).toEqual({
			from: 1,
			front: ['about-left'],
			back: null,
			under: ['about-right'],
		});
		expect(sheet(place('about', 1), place('cover'))).toEqual({
			from: -1,
			front: ['cover-left', 'cover-right'],
			back: null,
			under: ['about-right'],
		});
	});
});

describe('turning a page from its edge', () => {
	it('visits each leaf in order on one page and stops at both covers', () => {
		const stops = [
			place('cover'),
			place('about'),
			place('about', 1),
			place('learning'),
			place('learning', 1),
		];
		for (const [index, here] of stops.entries()) {
			expect(adjacentPage(here, 1, true)).toEqual(stops[index + 1] ?? null);
			expect(adjacentPage(here, -1, true)).toEqual(stops[index - 1] ?? null);
		}
	});
	it('moves by spread after a rotation to landscape', () => {
		expect(adjacentPage(place('about', 1), 1, false)).toEqual(place('learning'));
		expect(adjacentPage(place('learning'), -1, false)).toEqual(place('about'));
		expect(adjacentPage(place('learning'), 1, false)).toBeNull();
	});
});
