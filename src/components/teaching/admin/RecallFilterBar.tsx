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
		<div className={analyticsStyles.controlWrap}>
			<div className={analyticsStyles.controlBar}>
				<div className={analyticsStyles.controlSelects}>
					<label className={analyticsStyles.controlField}>
						<span className={analyticsStyles.controlFieldLabel}>Môn học</span>
						<select
							name="course"
							value={filters.course}
							onChange={(event) => handleCourseChange(event.target.value)}
							className={analyticsStyles.controlSelect}
						>
							<option value="">Tất cả môn học</option>
							{options.courses.map((item) => (
								<option key={item.id} value={item.id}>
									{item.name}
								</option>
							))}
						</select>
					</label>

					<label className={analyticsStyles.controlField}>
						<span className={analyticsStyles.controlFieldLabel}>Nguồn lớp</span>
						<select
							name="class"
							value={filters.class}
							onChange={(event) => navigate({ class: event.target.value })}
							className={analyticsStyles.controlSelect}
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

					<label className={analyticsStyles.controlField}>
						<span className={analyticsStyles.controlFieldLabel}>Bộ thẻ</span>
						<select
							name="deck"
							value={filters.deck}
							onChange={(event) => navigate({ deck: event.target.value })}
							className={analyticsStyles.controlSelect}
						>
							<option value="">Tất cả bộ thẻ</option>
							{visibleDecks.map((item) => (
								<option key={item.id} value={item.id}>
									{item.name}
								</option>
							))}
						</select>
					</label>

					{hasActiveFilters ? (
						<button
							type="button"
							className={`${adminStyles.button} ${adminStyles.quiet} ${adminStyles.buttonSm}`}
							onClick={() => navigate({ course: '', class: '', deck: '' })}
						>
							Xóa lọc
						</button>
					) : null}
				</div>

				<div className={analyticsStyles.controlRight}>
					<nav aria-label="Khoảng ngày nhanh" className={analyticsStyles.presetGroup}>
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
									className={analyticsStyles.presetItem}
									aria-current={activePreset === days ? 'true' : undefined}
								>
									{days} ngày
								</Link>
							);
						})}
						<button
							type="button"
							className={analyticsStyles.presetItem}
							aria-current={showCustom && activePreset === null ? 'true' : undefined}
							aria-expanded={showCustom}
							onClick={() => setShowCustom((v) => !v)}
						>
							<Icon name="calendar_month" size={14} />
							Tùy chọn
						</button>
					</nav>

					<a
						href={recallExportHref(filters, exportView)}
						className={`${adminStyles.button} ${adminStyles.secondary} ${adminStyles.buttonSm}`}
					>
						<Icon name="download" size={14} />
						Tải CSV
					</a>
				</div>
			</div>

			{showCustom ? (
				<form onSubmit={handleCustomSubmit} className={analyticsStyles.customRangeBar}>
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
					<AdminButton type="submit" icon="filter" size="sm">
						Áp dụng khoảng ngày
					</AdminButton>
				</form>
			) : null}

			<div className={analyticsStyles.controlMetaRow}>
				<p className="text-xs text-muted tabular-nums">
					Đang xem: <strong className="text-foreground">{formatDayVi(filters.start)}</strong> –{' '}
					<strong className="text-foreground">{formatDayVi(filters.end)}</strong> (
					{report.daily.length} ngày) · So sánh với {formatDayVi(previousRange.start)} –{' '}
					{formatDayVi(previousRange.end)}
				</p>
				<AnalyticsMethodology items={RECALL_METHODOLOGY} />
			</div>
		</div>
	);
}
