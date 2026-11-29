import { NextResponse } from 'next/server';

import {
	formatDateTimeVi,
	formatDuration,
	formatPercent,
	toCsv,
} from '@/components/admin/analytics/format';
import {
	getLearnOverviewReport,
	getLearnStudyReport,
	parseLearnAnalyticsRange,
} from '@/features/learn';
import { withAdmin } from '@/lib/apiUtils';

const PACE_LABELS = {
	unused: 'Chưa có lượt',
	fast: 'Đọc nhanh',
	normal: 'Ổn định',
	slow: 'Dừng lâu',
} as const;

const STATUS_LABELS = {
	completed: 'Hoàn thành',
	active: 'Đang học',
	browse_only: 'Chỉ mở xem',
	dormant: 'Ngủ đông',
} as const;

export const GET = withAdmin(async (request) => {
	const params = request.nextUrl.searchParams;
	const course = params.get('course') || 'all';
	const view = params.get('view') || (course === 'all' ? 'courses' : 'learners');
	const range = parseLearnAnalyticsRange({
		days: params.get('days') ?? undefined,
		start: params.get('start') ?? undefined,
		end: params.get('end') ?? undefined,
	});

	let csv = '';
	let filename = `thong-ke-khoa-hoc-${range.startIso}-${range.endIso}.csv`;

	if (course === 'all') {
		const report = await getLearnOverviewReport(range);
		csv = toCsv(
			[
				'Khóa học',
				'Slug',
				'Trạng thái',
				'Tài khoản vào',
				'Người học thực tế',
				'Tỷ lệ kích hoạt',
				'Tổng thời lượng (giây)',
				'Tổng thời lượng',
				'TB / người học',
				'Hoàn thành mục (trong kỳ)',
				'Hoàn thành 100% khóa',
				'Người xem Phản biện',
			],
			report.courses.map((row) => [
				row.title,
				row.slug,
				row.status,
				row.visitors,
				row.activeLearners,
				formatPercent(row.activeLearners, row.visitors),
				row.totalSeconds,
				formatDuration(row.totalSeconds),
				row.activeLearners ? formatDuration(row.avgSecondsPerActiveLearner) : '—',
				row.completionsInPeriod,
				row.completedCourseLearners,
				row.discussionLearners,
			]),
		);
	} else if (view === 'curriculum') {
		const report = await getLearnStudyReport(course, range, 1);
		filename = `thong-ke-${report.course.slug}-lo-trinh-${range.startIso}-${range.endIso}.csv`;
		csv = toCsv(
			[
				'Bài',
				'Mục',
				'Loại',
				'Ước tính (phút)',
				'Người đọc',
				'Tổng thời lượng (giây)',
				'TB / người đọc',
				'Đánh giá nhịp đọc',
				'Đã hoàn thành (tích lũy)',
				'Hoàn thành trong kỳ',
				'Số ghi chú',
			],
			report.curriculum.map((row) => [
				row.lessonTitle,
				row.title,
				row.type === 'DISCUSSION' ? 'Câu hỏi phản biện' : 'Bài giảng',
				row.estimatedMinutes,
				row.learners,
				row.seconds,
				row.learners ? formatDuration(row.avgSeconds) : '—',
				PACE_LABELS[row.pace],
				row.completedCount,
				row.completedInPeriod,
				row.notesCount,
			]),
		);
	} else {
		const report = await getLearnStudyReport(course, range, 1, { pageSize: 1000 });
		filename = `thong-ke-${report.course.slug}-hoc-vien-${range.startIso}-${range.endIso}.csv`;
		csv = toCsv(
			[
				'Họ tên',
				'Email',
				'Trạng thái',
				'Phiên',
				'Ngày có học',
				'Thời lượng (giây)',
				'Thời lượng',
				'Mục hoàn thành',
				'Tổng bài giảng',
				'Tiến độ (%)',
				'Hoàn thành trong kỳ',
				'Số ghi chú',
				'Hoạt động gần nhất',
			],
			report.learners.map((row) => [
				row.name,
				row.email || row.userId,
				STATUS_LABELS[row.status],
				row.sessions,
				row.activeDays,
				row.seconds,
				formatDuration(row.seconds),
				row.completedSections,
				row.sectionCount,
				`${row.progressPercent}%`,
				row.completedInPeriod,
				row.notesCount,
				formatDateTimeVi(row.lastActivityAt),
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
