'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import { AnalyticsMethodology, analyticsStyles, formatDayVi } from '@/components/admin/analytics';
import { AdminButton } from '@/components/admin/AdminPrimitives';
import adminStyles from '@/components/admin/AdminStudio.module.css';
import { Icon } from '@/components/ui/Icon';
import { routes } from '@/config/routes';
import { LEARN_RANGE_PRESETS } from '@/features/learn/studyReportTime';
import { learnExportHref, learnReportHref } from './reportPresentation';

export type LearnCourseOption = {
	id: string;
	slug: string;
	title: string;
};

const LEARN_METHODOLOGY = [
	'Thời gian học chỉ cộng khi một mục học đang mở, tab trình duyệt đang hiển thị và có thao tác gần đây (tạm dừng sau 5 phút không tương tác).',
	'Mỗi tài khoản chỉ có tối đa một bộ đếm hoạt động cùng lúc để không bị cộng trùng khi mở nhiều tab hoặc nhiều thiết bị.',
	'Phiên học mới bắt đầu sau 30 phút không hoạt động; lượt xem của tài khoản admin không được ghi nhận.',
	'Tiến độ hoàn thành khóa tính trên các mục Bài giảng (READING). Câu hỏi phản biện (DISCUSSION) là lớp nâng cao tự chọn nên được tách riêng.',
	'Ngày và khung giờ được tính theo giờ Việt Nam (UTC+7); tỷ lệ thay đổi (▲/▼) so sánh với khoảng ngày liền trước có cùng độ dài.',
] as const;

export function LearnFilterBar({
	courses,
	selectedCourse,
	range,
	activeTab,
}: {
	courses: LearnCourseOption[];
	selectedCourse: string;
	range: {
		startIso: string;
		endIso: string;
		spanDays: number;
		presetDays: number | null;
		prevStartIso: string;
		prevEndIso: string;
	};
	activeTab: string;
}) {
	const router = useRouter();
	const [showCustom, setShowCustom] = useState(range.presetDays === null);
	const [start, setStart] = useState(range.startIso);
	const [end, setEnd] = useState(range.endIso);

	const baseState = {
		course: selectedCourse,
		days: range.presetDays,
		start: range.presetDays ? undefined : range.startIso,
		end: range.presetDays ? undefined : range.endIso,
	};

	function handleCourseChange(nextCourse: string) {
		router.push(learnReportHref({ ...baseState, course: nextCourse, page: 1 }));
	}

	function handleCustomSubmit(event: FormEvent) {
		event.preventDefault();
		if (!start || !end || start > end) return;
		router.push(
			learnReportHref({
				course: selectedCourse,
				days: null,
				start,
				end,
				tab: activeTab,
				page: 1,
			}),
		);
	}

	const exportView =
		selectedCourse === 'all' ? 'courses' : activeTab === 'curriculum' ? 'curriculum' : 'learners';

	return (
		<div className="space-y-3">
			<div className={adminStyles.toolbar}>
				<label className={adminStyles.field}>
					Khóa học
					<select
						name="course"
						disabled={!courses.length}
						value={selectedCourse}
						onChange={(event) => handleCourseChange(event.target.value)}
						className={adminStyles.control}
					>
						{!courses.length ? (
							<option value="">Chưa có khóa học</option>
						) : (
							<>
								{courses.length > 1 ? <option value="all">Tất cả khóa học</option> : null}
								{courses.map((course) => (
									<option key={course.id} value={course.slug}>
										{course.title}
									</option>
								))}
							</>
						)}
					</select>
				</label>

				{courses.length > 0 ? (
					<div className={analyticsStyles.filterChipRow}>
						<nav aria-label="Khoảng thời gian" className={adminStyles.chips}>
							{LEARN_RANGE_PRESETS.map((value) => (
								<Link
									key={value}
									href={learnReportHref({
										course: selectedCourse,
										days: value,
										tab: activeTab,
									})}
									className={adminStyles.chip}
									aria-current={range.presetDays === value ? 'true' : undefined}
								>
									{value} ngày
								</Link>
							))}
							<button
								type="button"
								className={adminStyles.chip}
								aria-current={showCustom && range.presetDays === null ? 'true' : undefined}
								aria-expanded={showCustom}
								onClick={() => setShowCustom((value) => !value)}
							>
								<Icon name="calendar_month" size={16} />
								Tùy chọn
							</button>
						</nav>

						<a
							href={learnExportHref(baseState, exportView)}
							className={`${adminStyles.button} ${adminStyles.secondary}`}
						>
							<Icon name="download" size={16} />
							Tải CSV
						</a>

						{selectedCourse && selectedCourse !== 'all' ? (
							<nav className={adminStyles.chips} aria-label="Mở khóa học">
								<Link href={routes.learnStudio(selectedCourse)} className={adminStyles.chip}>
									Mở Studio
								</Link>
								<Link href={routes.learnCourse(selectedCourse)} className={adminStyles.chip}>
									Xem khóa
								</Link>
							</nav>
						) : null}
					</div>
				) : null}
			</div>

			{showCustom && courses.length > 0 ? (
				<form onSubmit={handleCustomSubmit} className={adminStyles.toolbar}>
					<label className={adminStyles.field}>
						Từ ngày
						<input
							type="date"
							required
							value={start}
							onChange={(event) => setStart(event.target.value)}
							className={adminStyles.control}
						/>
					</label>
					<label className={adminStyles.field}>
						Đến ngày
						<input
							type="date"
							required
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

			{courses.length > 0 ? (
				<div className="flex flex-wrap items-center justify-between gap-3">
					<p className="text-xs text-muted tabular-nums">
						Đang xem: <strong>{formatDayVi(range.startIso)}</strong> –{' '}
						<strong>{formatDayVi(range.endIso)}</strong> ({range.spanDays} ngày) · So sánh với{' '}
						{formatDayVi(range.prevStartIso)} – {formatDayVi(range.prevEndIso)}
					</p>
					<AnalyticsMethodology items={LEARN_METHODOLOGY} />
				</div>
			) : null}
		</div>
	);
}
