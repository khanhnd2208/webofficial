/**
 * Format raw university term strings for human reading without mutating stored DB values.
 * Example: "HỌC KỲ 1 - NĂM HỌC 2026 - 2027" -> "Học kỳ 1 · 2026–2027".
 */
export function formatTeachingTerm(raw: string): string {
	const cleaned = raw.replace(/\s+/g, ' ').trim();
	if (!cleaned) return '';

	const match = cleaned.match(
		/^(?:học\s*kỳ|hk)\s*(\d+|hè|he)\s*(?:[-–—·/]\s*)?(?:năm\s*học\s*)?(\d{4})\s*[-–—]\s*(\d{4})$/i,
	);
	if (!match) return cleaned;

	const [, periodRaw, startYear, endYear] = match;
	const period = /^h[eè]$/i.test(periodRaw) ? 'hè' : periodRaw;
	return `Học kỳ ${period} · ${startYear}–${endYear}`;
}
