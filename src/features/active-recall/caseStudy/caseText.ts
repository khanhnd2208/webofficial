/**
 * Turns case text into blocks of inline nodes so React can render it without
 * HTML strings. Supported: blank-line paragraphs, `- ` bullet lists, single
 * line breaks, `**bold**`, and `[T]…[/T]` for theory in model answers.
 */

export type CaseInline =
	| { type: 'text'; text: string }
	| { type: 'break' }
	| { type: 'strong'; children: CaseInline[] }
	| { type: 'theory'; children: CaseInline[] };

export type CaseBlock =
	| { type: 'paragraph'; children: CaseInline[] }
	| { type: 'list'; items: CaseInline[][] };

type Frame = { kind: 'root' | 'strong' | 'theory'; children: CaseInline[]; marker: string };

const TOKEN = /(\[T\]|\[\/T\]|\*\*|\n)/gi;

export function parseCaseInline(text: string): CaseInline[] {
	const stack: Frame[] = [{ kind: 'root', children: [], marker: '' }];
	const top = () => stack[stack.length - 1];
	const pushText = (value: string) => {
		if (!value) return;
		const children = top().children;
		const last = children[children.length - 1];
		if (last?.type === 'text') last.text += value;
		else children.push({ type: 'text', text: value });
	};
	const closeTop = () => {
		const frame = stack.pop()!;
		top().children.push({ type: frame.kind as 'strong' | 'theory', children: frame.children });
	};

	for (const part of text.split(TOKEN)) {
		if (!part) continue;
		const upper = part.toUpperCase();
		if (part === '\n') {
			top().children.push({ type: 'break' });
		} else if (upper === '[T]') {
			stack.push({ kind: 'theory', children: [], marker: part });
		} else if (upper === '[/T]') {
			const index = stack.map((frame) => frame.kind).lastIndexOf('theory');
			if (index < 1) {
				pushText(part);
				continue;
			}
			while (stack.length - 1 > index) closeTop();
			closeTop();
		} else if (part === '**') {
			if (top().kind === 'strong') closeTop();
			else stack.push({ kind: 'strong', children: [], marker: part });
		} else {
			pushText(part);
		}
	}

	// Unclosed markers stay as literal text.
	while (stack.length > 1) {
		const frame = stack.pop()!;
		pushText(frame.marker);
		for (const child of frame.children) {
			if (child.type === 'text') pushText(child.text);
			else top().children.push(child);
		}
	}
	return stack[0].children;
}

export function parseCaseBlocks(text: string): CaseBlock[] {
	return text
		.replace(/\r\n?/g, '\n')
		.split(/\n\s*\n/)
		.map((chunk) => chunk.trim())
		.filter(Boolean)
		.map((chunk): CaseBlock => {
			const lines = chunk.split('\n');
			if (lines.every((line) => /^\s*[-*•]\s+/.test(line))) {
				return {
					type: 'list',
					items: lines.map((line) => parseCaseInline(line.replace(/^\s*[-*•]\s+/, '').trim())),
				};
			}
			return {
				type: 'paragraph',
				children: parseCaseInline(lines.map((l) => l.trim()).join('\n')),
			};
		});
}

/** Plain text without markup, for previews and length checks. */
export function caseTextToPlain(text: string) {
	return text
		.replace(/\[\/?T\]/gi, '')
		.replace(/\*\*/g, '')
		.replace(/\s+/g, ' ')
		.trim();
}
