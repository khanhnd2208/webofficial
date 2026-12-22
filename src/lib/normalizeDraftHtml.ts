/** Reduces editor HTML to what a reader sees, so formatting noise does not count as an edit. */
export function normalizeDraftHtml(value: string | undefined | null): string {
	if (!value) return '';
	let html = value
		.replace(/\u00a0/g, ' ')
		.replace(/&nbsp;/gi, ' ')
		.replace(/<(strong|b)(\s[^>]*)?>/gi, '<strong>')
		.replace(/<\/(strong|b)>/gi, '</strong>')
		.replace(/<(em|i)(\s[^>]*)?>/gi, '<em>')
		.replace(/<\/(em|i)>/gi, '</em>')
		.replace(/\s+(?:class|style|target|rel|dir)="[^"]*"/gi, '')
		.replace(/<(p|h[1-6]|li|ul|ol|td|th|div|span)(\s+)>/gi, '<$1>');
	for (let i = 0; i < 3; i += 1) {
		const next = html
			.replace(/<li>\s*<p>([\s\S]*?)<\/p>\s*<\/li>/gi, '<li>$1</li>')
			.replace(/<(td|th)>\s*<p>([\s\S]*?)<\/p>\s*<\/\1>/gi, '<$1>$2</$1>')
			.replace(/<span>([\s\S]*?)<\/span>/gi, '$1');
		if (next === html) break;
		html = next;
	}
	return html
		.replace(/<p>(?:\s|<br\s*\/?>)*<\/p>/gi, '')
		.replace(/<br\s*\/?>/gi, '')
		.replace(/\s+/g, ' ')
		.replace(/>\s+</g, '><')
		.trim();
}
