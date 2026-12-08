import { describe, expect, it } from 'vitest';

import { caseTextToPlain, parseCaseBlocks, parseCaseInline } from './caseText';

describe('parseCaseInline', () => {
	it('nests bold inside theory', () => {
		expect(parseCaseInline('A [T]**training**: a plan.[/T] end')).toEqual([
			{ type: 'text', text: 'A ' },
			{
				type: 'theory',
				children: [
					{ type: 'strong', children: [{ type: 'text', text: 'training' }] },
					{ type: 'text', text: ': a plan.' },
				],
			},
			{ type: 'text', text: ' end' },
		]);
	});

	it('keeps unclosed markers as text', () => {
		expect(parseCaseInline('a [T]b')).toEqual([{ type: 'text', text: 'a [T]b' }]);
		expect(parseCaseInline('x[/T]')).toEqual([{ type: 'text', text: 'x[/T]' }]);
		expect(parseCaseInline('**bold')).toEqual([{ type: 'text', text: '**bold' }]);
	});

	it('closes bold left open inside a theory span', () => {
		expect(parseCaseInline('[T]**a[/T]')).toEqual([
			{ type: 'theory', children: [{ type: 'strong', children: [{ type: 'text', text: 'a' }] }] },
		]);
	});
});

describe('parseCaseBlocks', () => {
	it('splits paragraphs, lists and line breaks', () => {
		expect(parseCaseBlocks('One\ntwo\n\n- x\n- y')).toEqual([
			{
				type: 'paragraph',
				children: [{ type: 'text', text: 'One' }, { type: 'break' }, { type: 'text', text: 'two' }],
			},
			{
				type: 'list',
				items: [[{ type: 'text', text: 'x' }], [{ type: 'text', text: 'y' }]],
			},
		]);
	});
});

describe('caseTextToPlain', () => {
	it('drops markup', () => {
		expect(caseTextToPlain('[T]**a**[/T]  b')).toBe('a b');
	});
});
