import { describe, expect, it } from 'vitest';

import { normalizeDraftHtml } from './normalizeDraftHtml';

describe('normalizeDraftHtml', () => {
	it('treats empty Tiptap paragraphs as no content', () => {
		expect(normalizeDraftHtml(undefined)).toBe('');
		expect(normalizeDraftHtml('<p></p>')).toBe('');
		expect(normalizeDraftHtml('<p><br></p>')).toBe('');
	});

	it('ignores tag spelling, attributes and list paragraphs', () => {
		expect(normalizeDraftHtml('<p class="x"><b>A</b>&nbsp;<i>b</i></p>')).toBe(
			normalizeDraftHtml('<p><strong>A</strong> <em>b</em></p>'),
		);
		expect(normalizeDraftHtml('<ul><li><p>A</p></li></ul>')).toBe('<ul><li>A</li></ul>');
	});
});
