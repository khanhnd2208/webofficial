/**
 * Splits a case intro such as "留得青山在，不怕没柴烧 — Còn giữ được non xanh…"
 * into the original saying and its translation, at the first spaced dash
 * (em, en, or hyphen). An intro without one is all saying.
 */
export function splitIntroQuote(intro: string): { saying: string; translation?: string } {
	const match = /\s+[—–-]\s+/.exec(intro);
	if (!match) return { saying: intro.trim() };
	const saying = intro.slice(0, match.index).trim();
	const translation = intro.slice(match.index + match[0].length).trim();
	if (!saying || !translation) return { saying: intro.trim() };
	return { saying, translation };
}
