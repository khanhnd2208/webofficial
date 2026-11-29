'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState, type FormEvent } from 'react';

import { AnalyticsMethodology, analyticsStyles, formatDayVi } from '@/components/admin/analytics';
import { AdminButton } from '@/components/admin/AdminPrimitives';
import adminStyles from '@/components/admin/AdminStudio.module.css';
import { Icon } from '@/components/ui/Icon';
import type { RecallReport } from '@/features/active-recall/analytics/contracts';
import {
	RECALL_RANGE_PRESETS,
	activeRecallPreset,
	recallExportHref,
	recallReportHref,
} from './recallReportLinks';

const RECALL_METHODOLOGY = [
	'Mã khách đại diện cho một trình duyệt ẩn danh (cookie httpOnly). Đổi thiết bị, dùng ẩn danh hoặc xóa cookie sẽ tạo mã khách mới.',
	'Khách đã học là khách có ít nhất 1 thao tác học (lật đáp án, chuyển thẻ hoặc bật song ngữ); mở trang rồi thoát chỉ tính vào Khách truy cập.',
	'Độ phủ sĩ số lớp là ước lượng tương đối giữa số khách đã học qua link lớp và sĩ số lớp hiện tại — nguồn lớp phản ánh đường dẫn truy cập, không định danh sinh viên.',
	'Thời gian học tạm dừng khi ẩn tab hoặc không tương tác 5 phút; phiên mới bắt đầu sau 30 phút nghỉ. Ngày và khung giờ tính theo giờ Việt Nam (UTC+7).',
	'Ôn lặp lại (≥ 2 ngày) đếm khách học nhiều ngày trong kỳ; Quay lại từ kỳ trước đếm khách từng học trước ngày bắt đầu với cùng bộ lọc.',
] as const;

export function RecallFilterBar({
	report,
	activeTab,
}: {
	report: RecallReport;
	activeTab: string;
}) {
	const router = useRouter();
	const { filters, options, previousRange, today } = report;
	const activePreset = activeRecallPreset(filters.start, filters.end, today);

	const [showCustom, setShowCustom] = useState(activePreset === null);
	const [start, setStart] = useState(filters.start);
	const [end, setEnd] = useState(filters.end);

	// Cascading options: selecting a course narrows classes and decks immediately.
	const visibleClasses = useMemo(
		() =>
			filters.course
				? options.classes.filter((item) => item.courseId === filters.course)
				: options.classes,
		[filters.course, options.classes],
	);
	const visibleDecks = useMemo(
		() =>
			filters.course
				? options.decks.filter((item) => item.courseId === filters.course)
				: options.decks,
		[filters.course, options.decks],
	);

	const hasActiveFilters = Boolean(filters.course || filters.class || filters.deck);

	function navigate(overrides: Partial<typeof filters>) {
		router.push(
			recallReportHref(filters, {
				...overrides,
				visitor: '',
				page: 1,
				historyPage: 1,
				tab: activeTab,
			}),
		);
	}

	function handleCourseChange(nextCourse: string) {
		const classStillValid =
			!nextCourse ||
			filters.class === '' ||
			filters.class === 'direct' ||
			options.classes.some((c) => c.id === filters.class && c.courseId === nextCourse);
		const deckStillValid =
			!nextCourse ||
			filters.deck === '' ||
			options.decks.some((d) => d.id === filters.deck && d.courseId === nextCourse);
		navigate({
			course: nextCourse,
			class: classStillValid ? filters.class : '',
			deck: deckStillValid ? filters.deck : '',
		});
	}

	function handleCustomSubmit(event: FormEvent) {
		event.preventDefault();
		if (!start || !end || start > end) return;
		navigate({ start, end });
	}

	const exportView =
		activeTab === 'classes'
			? 'classes'
			: activeTab === 'arena'
				? 'arena'
				: activeTab === 'visitors'
					? 'visitors'
					: 'decks';

	return (
		<div className="space-y-3">
			<div className={adminStyles.toolbar}>
				<label className={adminStyles.field}>
					Môn học
					<select
						name="course"
						value={filters.course}
						onChange={(event) => handleCourseChange(event.target.value)}
						className={adminStyles.control}
					>
						<option value="">Tất cả môn học</option>
						{options.courses.map((item) => (
							<option key={item.id} value={item.id}>
								{item.name}
							</option>
						))}
					</select>
				</label>

				<label className={adminStyles.field}>
					Nguồn lớp
					<select
						name="class"
						value={filters.class}
						onChange={(event) => navigate({ class: event.target.value })}
						className={adminStyles.control}
					>
						<option value="">Tất cả nguồn</option>
						<option value="direct">Không qua link lớp</option>
						{visibleClasses.map((item) => (
							<option key={item.id} value={item.id}>
								{item.name}
							</option>
						))}
					</select>
				</label>

				<label className={adminStyles.field}>
					Bộ thẻ
					<select
						name="deck"
						value={filters.deck}
						onChange={(event) => navigate({ deck: event.target.value })}
						className={adminStyles.control}
					>
						<option value="">Tất cả bộ thẻ</option>
						{visibleDecks.map((item) => (
							<option key={item.id} value={item.id}>
								{item.name}
							</option>
						))}
					</select>
				</label>

				<div className={analyticsStyles.filterChipRow}>
					<a
						href={recallExportHref(filters, exportView)}
						className={`${adminStyles.button} ${adminStyles.secondary}`}
					>
						<Icon name="download" size={16} />
						Tải CSV
					</a>
					{hasActiveFilters ? (
						<button
							type="button"
							className={`${adminStyles.button} ${adminStyles.quiet}`}
							onClick={() => navigate({ course: '', class: '', deck: '' })}
						>
							Xóa lọc
						</button>
					) : null}
				</div>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<nav aria-label="Khoảng ngày nhanh" className={adminStyles.chips}>
					{RECALL_RANGE_PRESETS.map((days) => {
						const presetEnd = today;
						const presetStart = new Date(Date.parse(presetEnd) - (days - 1) * 86_400_000)
							.toISOString()
							.slice(0, 10);
						return (
							<Link
								key={days}
								href={recallReportHref(filters, {
									start: presetStart,
									end: presetEnd,
									visitor: '',
									page: 1,
									historyPage: 1,
									tab: activeTab,
								})}
								className={adminStyles.chip}
								aria-current={activePreset === days ? 'true' : undefined}
							>
								{days} ngày
							</Link>
						);
					})}
					<button
						type="button"
						className={adminStyles.chip}
						aria-current={showCustom && activePreset === null ? 'true' : undefined}
						aria-expanded={showCustom}
						onClick={() => setShowCustom((v) => !v)}
					>
						<Icon name="calendar_month" size={16} />
						Tùy chọn
					</button>
				</nav>

				<AnalyticsMethodology items={RECALL_METHODOLOGY} />
			</div>

			{showCustom ? (
				<form onSubmit={handleCustomSubmit} className={adminStyles.toolbar}>
					<label className={adminStyles.field}>
						Từ ngày
						<input
							required
							type="date"
							name="start"
							value={start}
							onChange={(event) => setStart(event.target.value)}
							className={adminStyles.control}
						/>
					</label>
					<label className={adminStyles.field}>
						Đến ngày
						<input
							required
							type="date"
							name="end"
							value={end}
							min={start}
							onChange={(event) => setEnd(event.target.value)}
							className={adminStyles.control}
						/>
					</label>
					<AdminButton type="submit" icon="filter">
						Áp dụng khoảng ngày
					</AdminButton>
				</form>
			) : null}

			<p className="text-xs text-muted tabular-nums">
				Đang xem: <strong>{formatDayVi(filters.start)}</strong> –{' '}
				<strong>{formatDayVi(filters.end)}</strong> ({report.daily.length} ngày) · So sánh với{' '}
				{formatDayVi(previousRange.start)} – {formatDayVi(previousRange.end)}
			</p>
		</div>
	);
}
