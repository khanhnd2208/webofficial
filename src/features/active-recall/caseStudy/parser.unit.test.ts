import { describe, expect, it } from 'vitest';

import { parseCaseStudies } from './parser';

const SAMPLE = `#LESSON 1 | Managing HR (Ch1)

#CASE 1 | Opening Five New Stores

[INTRO]千军易得，一将难求 — Nghìn quân dễ kiếm, một tướng khó cầu.[/INTRO]

[CONTEXT]
Moon Coffee has 12 stores.

It plans 5 more.
[/CONTEXT]

[TEACHER_NOTE]Lý thuyết ẩn: Recruitment vs Selection[/TEACHER_NOTE]

[QUESTION a]
Explain the two purposes.
[/QUESTION]

[QUESTION b]
Evaluate the argument.
[/QUESTION]

[HINT]
- [ ] Human capital
- [x] Selection
- [X] Recruitment
[/HINT]

[ANSWER a]
The ads are [T]**recruitment**[/T].
[/ANSWER]

[MISTAKE a]
Gộp hai bước.
[/MISTAKE]

[ANSWER b]
The courses differ.
[/ANSWER]

#END CASE

#CASE 2 | Second
[CONTEXT]Short.[/CONTEXT]
[QUESTION a]Why?[/QUESTION]
[ANSWER a]Because.[/ANSWER]
#END CASE
`;

describe('parseCaseStudies', () => {
	it('reads lessons, cases, questions, hints and notes', () => {
		const result = parseCaseStudies(SAMPLE);
		expect(result.errors).toEqual([]);
		expect(result.warnings).toEqual([]);
		expect(result.cases).toHaveLength(2);
		const [first, second] = result.cases;
		expect(first).toMatchObject({
			lessonNumber: 1,
			lessonTitle: 'Managing HR (Ch1)',
			number: 1,
			title: 'Opening Five New Stores',
			intro: '千军易得，一将难求 — Nghìn quân dễ kiếm, một tướng khó cầu.',
			context: 'Moon Coffee has 12 stores.\n\nIt plans 5 more.',
			teacherNote: 'Lý thuyết ẩn: Recruitment vs Selection',
		});
		expect(first.hints).toEqual([
			{ label: 'Human capital', correct: false },
			{ label: 'Selection', correct: true },
			{ label: 'Recruitment', correct: true },
		]);
		expect(first.questions).toEqual([
			{
				label: 'a',
				prompt: 'Explain the two purposes.',
				answer: 'The ads are [T]**recruitment**[/T].',
				mistake: 'Gộp hai bước.',
			},
			{ label: 'b', prompt: 'Evaluate the argument.', answer: 'The courses differ.', mistake: '' },
		]);
		expect(first.source.startsWith('#CASE 1 | Opening Five New Stores')).toBe(true);
		expect(first.source.endsWith('#END CASE')).toBe(true);
		expect(second).toMatchObject({
			lessonNumber: 1,
			number: 2,
			intro: '',
			hints: [],
			context: 'Short.',
		});
	});

	it('uses the given lesson for a single case without a #LESSON line', () => {
		const result = parseCaseStudies(SAMPLE.split('\n').slice(2).join('\n'), {
			lesson: { number: 4, title: 'Kept' },
		});
		expect(result.cases.map((item) => [item.lessonNumber, item.lessonTitle])).toEqual([
			[4, 'Kept'],
			[4, 'Kept'],
		]);
	});

	it('reports missing answers, unmatched labels and hints without a correct box', () => {
		const result = parseCaseStudies(`#CASE 3 | Broken
[CONTEXT]x[/CONTEXT]
[QUESTION a]q[/QUESTION]
[ANSWER b]wrong label[/ANSWER]
[HINT]
- [ ] Only wrong
[/HINT]
#END CASE`);
		const messages = result.errors.map((issue) => issue.message);
		expect(messages).toContain('Câu a thiếu [ANSWER a]');
		expect(messages).toContain('[ANSWER b] không có [QUESTION b]');
		expect(messages).toContain('[HINT] cần ít nhất một ô [x]');
		expect(result.errors.every((issue) => issue.where === 'Case 3')).toBe(true);
	});

	it('flags unbalanced theory markers, duplicate numbers and unclosed tags', () => {
		const result = parseCaseStudies(`#CASE 1 | A
[CONTEXT]x[/CONTEXT]
[QUESTION a]q[/QUESTION]
[ANSWER a][T]open only[/ANSWER]
#END CASE
#CASE 1 | B
[CONTEXT]x
[QUESTION a]q[/QUESTION]
[ANSWER a]ok[/ANSWER]
#END CASE`);
		const messages = result.errors.map((issue) => issue.message);
		expect(messages).toContain('[ANSWER a] có [T] và [/T] không khớp');
		expect(messages).toContain('Số case bị trùng trong cùng một bài');
		expect(messages.some((message) => message.startsWith('Thẻ chưa đóng'))).toBe(true);
	});

	it('warns when #END CASE is missing and errors on empty input', () => {
		const open = parseCaseStudies(
			'#CASE 1 | A\n[CONTEXT]x[/CONTEXT]\n[QUESTION a]q[/QUESTION]\n[ANSWER a]y[/ANSWER]',
		);
		expect(open.errors).toEqual([]);
		expect(open.warnings).toEqual([{ where: 'Case 1', message: 'Thiếu dòng #END CASE' }]);
		expect(parseCaseStudies('   ').errors[0]?.message).toMatch(/Không tìm thấy case/);
	});
});
