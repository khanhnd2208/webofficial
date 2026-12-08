import { describe, expect, it } from 'vitest';

import { splitIntroQuote } from './introQuote';

describe('splitIntroQuote', () => {
	it('splits the saying from its translation at an em dash', () => {
		expect(
			splitIntroQuote('留得青山在，不怕没柴烧 — Còn giữ được non xanh, lo gì thiếu củi đốt.'),
		).toEqual({
			saying: '留得青山在，不怕没柴烧',
			translation: 'Còn giữ được non xanh, lo gì thiếu củi đốt.',
		});
	});

	it('accepts an en dash or a spaced hyphen', () => {
		expect(splitIntroQuote('千军易得 – One general')).toEqual({
			saying: '千军易得',
			translation: 'One general',
		});
		expect(splitIntroQuote('A - B')).toEqual({ saying: 'A', translation: 'B' });
	});

	it('keeps an intro without a separator whole', () => {
		expect(splitIntroQuote('  well-known saying  ')).toEqual({ saying: 'well-known saying' });
		expect(splitIntroQuote('Saying —')).toEqual({ saying: 'Saying —' });
	});
});
