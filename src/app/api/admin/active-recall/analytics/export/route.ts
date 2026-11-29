import { NextResponse } from 'next/server';

import {
	formatDateTimeVi,
	formatDecimal,
	formatDuration,
	formatPercent,
	toCsv,
} from '@/components/admin/analytics/format';
import { getRecallReport } from '@/features/active-recall/analytics/report';
import type { RecallRouteHandler } from '@/features/active-recall/analytics/request';
import { recallReportFilters } from '@/features/active-recall/analytics/time';
import { withAdmin } from '@/lib/apiUtils';

export const GET: RecallRouteHandler = withAdmin(async (request) => {
	const raw = Object.fromEntries(request.nextUrl.searchParams);
	const view = raw.view || 'decks';
	const filters = recallReportFilters(raw);
	const report = await getRecallReport(filters);

	let csv = '';
	let filename = `thong-ke-recall-${view}-${filters.start}-${filters.end}.csv`;

	if (view === 'classes') {
		csv = toCsv(
			[
				'Nguồn lớp',
				'Môn học',
				'Sĩ số',
				'Lượt mở',
				'Khách truy cập',
				'Khách đã học',
				'Độ phủ ước lượng',
				'Phiên đã học',
				'Thời lượng (giây)',
				'Thời lượng',
				'Mở đáp án',
			],
			report.classes.map((row) => [
				row.className,
				row.courseName,
				row.studentCount ?? '—',
				row.opens,
				row.visitors,
				row.learners,
				row.studentCount ? formatPercent(row.learners, row.studentCount) : '—',
				row.sessions,
				row.seconds,
				formatDuration(row.seconds),
				row.reveals,
			]),
		);
	} else if (view === 'arena') {
		csv = toCsv(
			[
				'Câu hỏi',
				'Bộ thẻ',
				'Môn học',
				'Tổng lượt gọi',
				'Đạt',
				'Chưa đạt',
				'Bỏ qua',
				'Tỷ lệ chưa đạt (%)',
				'Lượt tự mở bộ thẻ',
				'Lượt tự mở đáp án',
			],
			report.arena.hardCards.map((row) => [
				row.question,
				row.deckTitle || '—',
				row.courseName,
				row.totalTurns,
				row.passCount,
				row.failCount,
				row.skipCount,
				`${row.failRate}%`,
				row.selfStudyOpens,
				row.selfStudyReveals,
			]),
		);
	} else if (view === 'visitors') {
		csv = toCsv(
			[
				'Mã khách',
				'Trạng thái',
				'Lần đầu truy cập',
				'Lần cuối truy cập',
				'Ngày học',
				'Phiên đã học',
				'Bộ thẻ',
				'Mở đáp án',
				'Thời lượng (giây)',
				'Thời lượng',
			],
			report.visitors.map((row) => [
				`Khách ${row.publicId.slice(0, 8)}`,
				row.engaged ? 'Đã học' : 'Chỉ mở xem',
				formatDateTimeVi(row.firstSeenAt),
				formatDateTimeVi(row.lastSeenAt),
				row.days,
				row.sessions,
				row.deckCount,
				row.reveals,
				row.seconds,
				formatDuration(row.seconds),
			]),
		);
	} else {
		filename = `thong-ke-recall-bo-the-${filters.start}-${filters.end}.csv`;
		csv = toCsv(
			[
				'Bộ thẻ',
				'Môn học',
				'Số thẻ',
				'Lượt mở',
				'Khách truy cập',
				'Khách đã học',
				'Tỷ lệ thực học',
				'Phiên đã học',
				'Thời lượng (giây)',
				'Thời lượng',
				'Mở đáp án',
				'TB mở đáp án / phiên',
			],
			report.decks.map((row) => [
				row.title,
				row.courseName,
				row.cardCount,
				row.opens,
				row.visitors,
				row.learners,
				formatPercent(row.learners, row.visitors),
				row.sessions,
				row.seconds,
				formatDuration(row.seconds),
				row.reveals,
				row.sessions ? formatDecimal(row.reveals / row.sessions, 1) : '—',
			]),
		);
	}

	return new NextResponse(`\uFEFF${csv}`, {
		headers: {
			'content-type': 'text/csv; charset=utf-8',
			'content-disposition': `attachment; filename="${filename}"`,
			'cache-control': 'no-store',
		},
	});
});
