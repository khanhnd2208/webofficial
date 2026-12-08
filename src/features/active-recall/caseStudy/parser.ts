import type { CaseHint, CaseParseIssue, CaseParseResult, CaseQuestion, ParsedCase } from './types';

/**
 * Reads the lecturer's case format:
 *
 *   #LESSON 1 | Title
 *   #CASE 1 | Title
 *   [INTRO]…[/INTRO]          (optional teaser on the intro card)
 *   [CONTEXT]…[/CONTEXT]
 *   [TEACHER_NOTE]…[/TEACHER_NOTE]
 *   [QUESTION a]…[/QUESTION]
 *   [HINT]- [x] concept …[/HINT]
 *   [ANSWER a]…[/ANSWER]
 *   [MISTAKE a]…[/MISTAKE]
 *   #END CASE
 *
 * Answers keep their `[T]…[/T]` and `**bold**` markup; `caseText` renders it.
 */

export const CASE_STUDY_MAX_CASES = 300;
export const CASE_STUDY_MAX_SOURCE_LENGTH = 1_000_000;

const LESSON_LINE = /^#\s*LESSON\s+(\d+)\s*(?:[|:\-–—]\s*(.*))?$/i;
const CASE_LINE = /^#\s*CASE\s+(\d+)\s*(?:[|:\-–—]\s*(.*))?$/i;
const END_LINE = /^#\s*END\s*CASE\s*$/i;
const BLOCK =
	/\[(INTRO|CONTEXT|TEACHER_NOTE|QUESTION|HINT|ANSWER|MISTAKE)(?:[ \t]+([A-Za-z0-9]+))?\]([\s\S]*?)\[\/\1\]/gi;
const HINT_LINE = /^[-*+]\s*\[([ xX])\]\s*(.+)$/;
const LONE_TAG = /\[\/?(INTRO|CONTEXT|TEACHER_NOTE|QUESTION|HINT|ANSWER|MISTAKE)\b[^\]]*\]/i;

type RawCase = {
	lessonNumber: number;
	lessonTitle: string;
	number: number;
	title: string;
	lines: string[];
	startLine: number;
	closed: boolean;
};

export type CaseParseOptions = {
	/** Lesson for cases that appear before any `#LESSON` line. */
	lesson?: { number: number; title: string };
};

function normalize(text: string) {
	return text.replace(/\r\n?/g, '\n').replace(/ /g, ' ');
}

function cleanBlock(text: string) {
	return text
		.split('\n')
		.map((line) => line.replace(/\s+$/, ''))
		.join('\n')
		.replace(/\n{3,}/g, '\n\n')
		.trim();
}

function balancedTheory(text: string) {
	const opens = text.match(/\[T\]/gi)?.length ?? 0;
	const closes = text.match(/\[\/T\]/gi)?.length ?? 0;
	return opens === closes;
}

function parseHints(body: string, where: string, warnings: CaseParseIssue[]): CaseHint[] {
	const hints: CaseHint[] = [];
	for (const raw of body.split('\n')) {
		const line = raw.trim();
		if (!line) continue;
		const match = HINT_LINE.exec(line);
		if (!match) {
			warnings.push({ where, message: `Dòng gợi ý không đúng dạng "- [x] khái niệm": ${line}` });
			continue;
		}
		hints.push({ label: match[2].trim(), correct: match[1].toLowerCase() === 'x' });
	}
	return hints;
}

function splitCases(text: string, options: CaseParseOptions, errors: CaseParseIssue[]) {
	const lines = normalize(text).split('\n');
	const cases: RawCase[] = [];
	let lesson = options.lesson ?? { number: 0, title: '' };
	let current: RawCase | null = null;
	const close = (closed: boolean) => {
		if (current) cases.push({ ...current, closed });
		current = null;
	};

	lines.forEach((line, index) => {
		const trimmed = line.trim();
		const lessonMatch = LESSON_LINE.exec(trimmed);
		if (lessonMatch) {
			close(false);
			lesson = { number: Number(lessonMatch[1]), title: (lessonMatch[2] ?? '').trim() };
			return;
		}
		const caseMatch = CASE_LINE.exec(trimmed);
		if (caseMatch) {
			close(false);
			current = {
				lessonNumber: lesson.number,
				lessonTitle: lesson.title,
				number: Number(caseMatch[1]),
				title: (caseMatch[2] ?? '').trim(),
				lines: [trimmed],
				startLine: index + 1,
				closed: false,
			};
			return;
		}
		if (END_LINE.test(trimmed)) {
			if (!current) {
				errors.push({ where: `Dòng ${index + 1}`, message: '#END CASE không có #CASE mở đầu' });
				return;
			}
			(current as RawCase).lines.push(trimmed);
			close(true);
			return;
		}
		if (current) {
			(current as RawCase).lines.push(line);
		} else if (trimmed && LONE_TAG.test(trimmed)) {
			errors.push({ where: `Dòng ${index + 1}`, message: 'Nội dung nằm ngoài #CASE … #END CASE' });
		}
	});
	close(false);
	return cases;
}

function parseCase(raw: RawCase, errors: CaseParseIssue[], warnings: CaseParseIssue[]) {
	const where = `${raw.lessonNumber ? `Bài ${raw.lessonNumber} · ` : ''}Case ${raw.number}`;
	const fail = (message: string) => errors.push({ where, message });
	if (!raw.closed) warnings.push({ where, message: 'Thiếu dòng #END CASE' });
	if (!raw.title) fail('Thiếu tiêu đề sau "#CASE n |"');

	const body = raw.lines.slice(1, raw.closed ? -1 : undefined).join('\n');
	let intro = '';
	let context = '';
	let teacherNote = '';
	let hints: CaseHint[] = [];
	let hintSeen = false;
	const prompts = new Map<string, string>();
	const answers = new Map<string, string>();
	const mistakes = new Map<string, string>();

	const leftover = body.replace(
		BLOCK,
		(_match, rawTag: string, rawLabel: string | undefined, content: string) => {
			const tag = rawTag.toUpperCase();
			const label = (rawLabel ?? '').toLowerCase();
			const value = cleanBlock(content);
			if (tag === 'INTRO') {
				if (intro) fail('Có nhiều hơn một [INTRO]');
				intro = value;
			} else if (tag === 'CONTEXT') {
				if (context) fail('Có nhiều hơn một [CONTEXT]');
				context = value;
			} else if (tag === 'TEACHER_NOTE') {
				teacherNote = teacherNote ? `${teacherNote}\n\n${value}` : value;
			} else if (tag === 'HINT') {
				if (hintSeen) fail('Có nhiều hơn một [HINT]');
				hintSeen = true;
				hints = parseHints(value, where, warnings);
			} else {
				const target = tag === 'QUESTION' ? prompts : tag === 'ANSWER' ? answers : mistakes;
				if (!label) fail(`[${tag}] thiếu nhãn câu, ví dụ [${tag} a]`);
				else if (target.has(label)) fail(`[${tag} ${label}] bị lặp`);
				else target.set(label, value);
			}
			return '';
		},
	);

	const stray = leftover.trim();
	if (stray) {
		if (LONE_TAG.test(stray)) fail(`Thẻ chưa đóng hoặc sai tên: ${stray.match(LONE_TAG)?.[0]}`);
		else warnings.push({ where, message: `Bỏ qua chữ nằm ngoài các thẻ: "${stray.slice(0, 60)}"` });
	}

	if (!context) fail('Thiếu [CONTEXT]');
	if (prompts.size === 0) fail('Cần ít nhất một [QUESTION]');
	const questions: CaseQuestion[] = [];
	for (const [label, prompt] of prompts) {
		const answer = answers.get(label) ?? '';
		if (!prompt) fail(`[QUESTION ${label}] đang trống`);
		if (!answer) fail(`Câu ${label} thiếu [ANSWER ${label}]`);
		else if (!balancedTheory(answer)) fail(`[ANSWER ${label}] có [T] và [/T] không khớp`);
		questions.push({ label, prompt, answer, mistake: mistakes.get(label) ?? '' });
	}
	for (const label of answers.keys()) {
		if (!prompts.has(label)) fail(`[ANSWER ${label}] không có [QUESTION ${label}]`);
	}
	for (const label of mistakes.keys()) {
		if (!prompts.has(label)) fail(`[MISTAKE ${label}] không có [QUESTION ${label}]`);
	}
	if (hintSeen) {
		if (hints.length === 0) fail('[HINT] không có khái niệm nào');
		else if (!hints.some((hint) => hint.correct)) fail('[HINT] cần ít nhất một ô [x]');
	}

	const parsed: ParsedCase = {
		lessonNumber: raw.lessonNumber,
		lessonTitle: raw.lessonTitle,
		number: raw.number,
		title: raw.title,
		intro,
		context,
		teacherNote,
		hints,
		questions,
		source: cleanBlock(raw.lines.join('\n')),
	};
	return parsed;
}

export function parseCaseStudies(text: string, options: CaseParseOptions = {}): CaseParseResult {
	const errors: CaseParseIssue[] = [];
	const warnings: CaseParseIssue[] = [];
	if (text.length > CASE_STUDY_MAX_SOURCE_LENGTH) {
		return { cases: [], errors: [{ where: 'Văn bản', message: 'Văn bản quá dài' }], warnings };
	}
	const raws = splitCases(text, options, errors);
	if (raws.length === 0 && errors.length === 0) {
		errors.push({
			where: 'Văn bản',
			message: 'Không tìm thấy case nào (cần dòng "#CASE n | Tiêu đề")',
		});
	}
	if (raws.length > CASE_STUDY_MAX_CASES) {
		errors.push({ where: 'Văn bản', message: `Tối đa ${CASE_STUDY_MAX_CASES} case mỗi lần nhập` });
	}
	const seen = new Set<string>();
	const cases = raws.map((raw) => {
		const key = `${raw.lessonNumber}:${raw.number}`;
		if (seen.has(key)) {
			errors.push({
				where: `${raw.lessonNumber ? `Bài ${raw.lessonNumber} · ` : ''}Case ${raw.number}`,
				message: 'Số case bị trùng trong cùng một bài',
			});
		}
		seen.add(key);
		return parseCase(raw, errors, warnings);
	});
	return { cases, errors, warnings };
}
