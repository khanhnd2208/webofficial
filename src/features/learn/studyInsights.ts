import type { AnalyticsInsight } from '@/components/admin/analytics/AnalyticsInsights';
import { formatDuration, formatNumber, formatPercent } from '@/components/admin/analytics/format';

export type LearnSectionPace = 'unused' | 'fast' | 'normal' | 'slow';

export type LearnInsightSection = {
	sectionId: string;
	lessonTitle: string;
	title: string;
	type: 'READING' | 'DISCUSSION';
	estimatedMinutes: number;
	learners: number;
	seconds: number;
	avgSeconds: number;
	completedCount: number;
	pace: LearnSectionPace;
};

export function classifySectionPace(
	learners: number,
	avgSeconds: number,
	estimatedMinutes: number,
): LearnSectionPace {
	if (learners <= 0) return 'unused';
	const estSeconds = Math.max(60, estimatedMinutes * 60);
	const ratio = avgSeconds / estSeconds;
	if (ratio < 0.4) return 'fast';
	if (ratio > 1.8) return 'slow';
	return 'normal';
}

export function buildCourseInsights(input: {
	visitors: number;
	activeLearners: number;
	discussionSectionCount: number;
	discussionLearners: number;
	sections: LearnInsightSection[];
	dormantCount: number;
}): AnalyticsInsight[] {
	const insights: AnalyticsInsight[] = [];

	// 1. Largest consecutive drop-off across reading sections
	const readings = input.sections.filter((s) => s.type === 'READING');
	let biggestDrop: {
		fromTitle: string;
		toTitle: string;
		fromLearners: number;
		toLearners: number;
		dropPct: number;
	} | null = null;
	for (let i = 1; i < readings.length; i += 1) {
		const prev = readings[i - 1]!;
		const curr = readings[i]!;
		if (prev.learners < 2) continue;
		const drop = prev.learners - curr.learners;
		if (drop <= 0) continue;
		const dropPct = Math.round((drop / prev.learners) * 100);
		if (dropPct >= 30 && (!biggestDrop || dropPct > biggestDrop.dropPct)) {
			biggestDrop = {
				fromTitle: prev.title,
				toTitle: curr.title,
				fromLearners: prev.learners,
				toLearners: curr.learners,
				dropPct,
			};
		}
	}
	if (biggestDrop) {
		insights.push({
			id: 'curriculum-dropoff',
			tone: 'warning',
			title: `Rơi ${biggestDrop.dropPct}% người đọc ở mục "${biggestDrop.toTitle}"`,
			detail: `Giảm từ ${formatNumber(biggestDrop.fromLearners)} xuống ${formatNumber(biggestDrop.toLearners)} người đọc so với mục liền trước ("${biggestDrop.fromTitle}").`,
			action: { label: 'Xem phễu lộ trình' },
		});
	}

	// 2. Pace anomaly (skimmed too quickly or stuck much longer than estimated)
	const fastSection = readings.find((s) => s.learners >= 2 && s.pace === 'fast');
	const slowSection = readings.find((s) => s.learners >= 2 && s.pace === 'slow');
	if (fastSection) {
		insights.push({
			id: 'pace-fast',
			tone: 'info',
			title: `Mục "${fastSection.title}" đang bị đọc khá nhanh`,
			detail: `TB ${formatDuration(fastSection.avgSeconds)} / người học so với ước tính ${fastSection.estimatedMinutes} phút.`,
			action: { label: 'Kiểm tra lộ trình' },
		});
	} else if (slowSection) {
		insights.push({
			id: 'pace-slow',
			tone: 'info',
			title: `Học viên dừng lâu ở mục "${slowSection.title}"`,
			detail: `TB ${formatDuration(slowSection.avgSeconds)} / người học (ước tính ${slowSection.estimatedMinutes} phút) — nội dung có thể dài hoặc khó.`,
			action: { label: 'Kiểm tra lộ trình' },
		});
	}

	// 3. Zero-activity sections or low activation / dormant learners
	const unusedCount = readings.filter((s) => s.learners === 0).length;
	const activationRatio = input.visitors > 0 ? input.activeLearners / input.visitors : 1;
	if (input.visitors >= 3 && activationRatio < 0.6) {
		const browseOnly = input.visitors - input.activeLearners;
		insights.push({
			id: 'low-activation',
			tone: 'warning',
			title: `${formatPercent(browseOnly, input.visitors)} tài khoản vào khóa nhưng chưa đọc mục nào`,
			detail: `${formatNumber(browseOnly)}/${formatNumber(input.visitors)} tài khoản chỉ mở trang tổng quan khóa học trong kỳ này.`,
			action: { label: 'Lọc học viên chưa đọc' },
		});
	} else if (unusedCount > 0 && readings.length > 0) {
		insights.push({
			id: 'unused-sections',
			tone: 'info',
			title: `${formatNumber(unusedCount)}/${formatNumber(readings.length)} bài giảng chưa có lượt đọc`,
			detail: 'Chưa có học viên nào dành thời gian tại các mục này trong khoảng ngày đang xem.',
			action: { label: 'Xem mục chưa có lượt' },
		});
	} else if (input.dormantCount > 0) {
		insights.push({
			id: 'dormant-learners',
			tone: 'warning',
			title: `${formatNumber(input.dormantCount)} học viên đang ngủ đông (>14 ngày)`,
			detail: 'Đã bắt đầu khóa học nhưng chưa hoàn thành và hơn 14 ngày chưa quay lại.',
			action: { label: 'Xem học viên ngủ đông' },
		});
	}

	// 4. Critical-thinking discussion adoption
	if (insights.length < 3 && input.discussionSectionCount > 0 && input.activeLearners >= 2) {
		const rate = Math.round((input.discussionLearners / input.activeLearners) * 100);
		insights.push({
			id: 'discussion-adoption',
			tone: rate >= 40 ? 'success' : 'info',
			title: `${rate}% người học đã mở Câu hỏi phản biện`,
			detail: `${formatNumber(input.discussionLearners)}/${formatNumber(input.activeLearners)} người học đã tương tác với lớp câu hỏi nâng cao.`,
			action: { label: 'Xem mục phản biện' },
		});
	}

	return insights.slice(0, 3);
}

export function buildAllCoursesInsights(input: {
	visitors: number;
	activeLearners: number;
	courses: Array<{
		slug: string;
		title: string;
		status: string;
		activeLearners: number;
		totalSeconds: number;
	}>;
}): AnalyticsInsight[] {
	const insights: AnalyticsInsight[] = [];
	const published = input.courses.filter((c) => c.status === 'PUBLISHED');
	const active = [...published].sort(
		(a, b) => b.activeLearners - a.activeLearners || b.totalSeconds - a.totalSeconds,
	);
	if (active[0] && active[0].activeLearners > 0) {
		insights.push({
			id: 'top-course',
			tone: 'success',
			title: `"${active[0].title}" dẫn đầu lượt học`,
			detail: `${formatNumber(active[0].activeLearners)} người học · ${formatDuration(active[0].totalSeconds)} trong khoảng đã chọn.`,
			action: { label: 'Mở chi tiết khóa' },
		});
	}
	const idlePublished = published.filter((c) => c.activeLearners === 0);
	if (idlePublished.length > 0) {
		insights.push({
			id: 'idle-courses',
			tone: 'warning',
			title: `${formatNumber(idlePublished.length)} khóa đã xuất bản chưa có lượt học`,
			detail: idlePublished
				.slice(0, 3)
				.map((c) => c.title)
				.join(', '),
		});
	}
	if (input.visitors >= 3 && input.activeLearners / input.visitors < 0.6) {
		const browseOnly = input.visitors - input.activeLearners;
		insights.push({
			id: 'overview-activation',
			tone: 'warning',
			title: `Tỷ lệ mở khóa → đọc bài đạt ${formatPercent(input.activeLearners, input.visitors)}`,
			detail: `${formatNumber(browseOnly)} tài khoản mở khóa nhưng chưa dành thời gian đọc mục nào.`,
		});
	}
	return insights.slice(0, 3);
}
