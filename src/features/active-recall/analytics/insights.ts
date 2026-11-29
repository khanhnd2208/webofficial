import type { AnalyticsInsight } from '@/components/admin/analytics/AnalyticsInsights';
import { formatNumber, formatPercent } from '@/components/admin/analytics/format';
import type { RecallReport } from './contracts';

export function buildRecallInsights(report: RecallReport): AnalyticsInsight[] {
	const insights: AnalyticsInsight[] = [];

	// 1. Active class with lowest estimated student coverage
	const rosterClasses = report.classes.filter(
		(cls) => !cls.isDirect && cls.studentCount !== null && cls.studentCount >= 5,
	);
	const lowCoverage = [...rosterClasses]
		.map((cls) => ({
			...cls,
			ratio: cls.learners / Math.max(1, cls.studentCount ?? 1),
		}))
		.sort((a, b) => a.ratio - b.ratio)[0];
	if (lowCoverage && lowCoverage.ratio < 0.35) {
		insights.push({
			id: 'low-class-coverage',
			tone: 'warning',
			title: `Lớp "${lowCoverage.className}" mới đạt ~${Math.round(lowCoverage.ratio * 100)}% độ phủ ôn tập`,
			detail: `${formatNumber(lowCoverage.learners)} khách đã học trên sĩ số ${formatNumber(lowCoverage.studentCount ?? 0)} SV trong khoảng đã chọn.`,
			action: { label: 'Xem bảng theo lớp' },
		});
	}

	// 2. Published decks with zero activity
	const unusedDecks = report.decks.filter((deck) => deck.isUnused);
	if (unusedDecks.length > 0) {
		const sample = unusedDecks
			.slice(0, 2)
			.map((d) => d.title)
			.join(', ');
		insights.push({
			id: 'unused-decks',
			tone: 'info',
			title: `${formatNumber(unusedDecks.length)} bộ thẻ công khai chưa có lượt học`,
			detail:
				unusedDecks.length > 2
					? `${sample} và ${unusedDecks.length - 2} bộ khác chưa được mở trong kỳ.`
					: `${sample} chưa được mở trong kỳ.`,
			action: { label: 'Lọc bộ thẻ 0 lượt' },
		});
	}

	// 3. Hardest Arena question
	const hardest = report.arena.hardCards.find((card) => card.failCount >= 2 && card.failRate >= 50);
	if (hardest) {
		const excerpt =
			hardest.question.length > 68 ? `${hardest.question.slice(0, 65)}...` : hardest.question;
		insights.push({
			id: 'arena-hard-card',
			tone: 'danger',
			title: `Câu hỏi hay sai ở Kiểm tra bài cũ (${hardest.failRate}% chưa đạt)`,
			detail: `"${excerpt}" — ${hardest.failCount}/${hardest.totalTurns} lượt chưa đạt${hardest.deckTitle ? ` (${hardest.deckTitle})` : ''}.`,
			action: { label: 'Xem tab Arena' },
		});
	}

	// 4. High bounce rate (opened without flipping a single card)
	if (insights.length < 3 && report.totals.visitors >= 4) {
		const activation = report.totals.learners / report.totals.visitors;
		if (activation < 0.5) {
			const bounced = report.totals.visitors - report.totals.learners;
			insights.push({
				id: 'high-bounce',
				tone: 'warning',
				title: `${formatPercent(bounced, report.totals.visitors)} khách mở thẻ nhưng chưa lật câu nào`,
				detail: `${formatNumber(report.totals.learners)}/${formatNumber(report.totals.visitors)} khách thực sự tương tác ôn tập trong kỳ này.`,
				action: { label: 'Xem danh sách khách' },
			});
		}
	}

	return insights.slice(0, 3);
}
