'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import {
	AnalyticsDistributionCard,
	AnalyticsRhythmCard,
	AnalyticsTrendChart,
	analyticsStyles,
	formatDateTimeVi,
	formatDecimal,
	formatDuration,
	formatNumber,
	formatPercent,
	formatShortDuration,
} from '@/components/admin/analytics';
import { AdminBadge } from '@/components/admin/AdminPrimitives';
import adminStyles from '@/components/admin/AdminStudio.module.css';
import {
	RECALL_REPORT_PAGE_SIZE,
	type RecallReport,
} from '@/features/active-recall/analytics/contracts';
import { recallReportHref, visitorLabel } from './recallReportLinks';

export type RecallTabId = 'overview' | 'classes' | 'decks' | 'arena' | 'visitors';
type DeckFilter = 'all' | 'active' | 'unused';
type VisitorSort = 'recent' | 'seconds' | 'days' | 'sessions';

export function RecallAnalyticsTabsContent({
	report,
	tab,
	deckFilter,
	onDeckFilterChange,
}: {
	report: RecallReport;
	tab: RecallTabId;
	deckFilter: DeckFilter;
	onDeckFilterChange: (next: DeckFilter) => void;
}) {
	const { filters, totals, frequency, arena } = report;
	const hasEngagedVisitors = report.visitors.some((v) => v.engaged);
	const [onlyEngaged, setOnlyEngaged] = useState(hasEngagedVisitors);
	const [visitorSort, setVisitorSort] = useState<VisitorSort>('recent');

	const trendPoints = useMemo(
		() =>
			report.daily.map((row) => ({
				day: row.day,
				values: {
					learners: row.learners,
					sessions: row.sessions,
					seconds: row.seconds,
					reveals: row.reveals,
				},
			})),
		[report.daily],
	);

	const filteredDecks = useMemo(() => {
		if (deckFilter === 'active') return report.decks.filter((d) => !d.isUnused);
		if (deckFilter === 'unused') return report.decks.filter((d) => d.isUnused);
		return report.decks;
	}, [deckFilter, report.decks]);

	const visibleVisitors = useMemo(() => {
		const base =
			onlyEngaged && hasEngagedVisitors
				? report.visitors.filter((v) => v.engaged)
				: report.visitors;
		return [...base].sort((a, b) => {
			if (visitorSort === 'seconds') return b.seconds - a.seconds;
			if (visitorSort === 'days') return b.days - a.days || b.seconds - a.seconds;
			if (visitorSort === 'sessions') return b.sessions - a.sessions || b.seconds - a.seconds;
			return b.lastSeenAt.localeCompare(a.lastSeenAt);
		});
	}, [hasEngagedVisitors, onlyEngaged, report.visitors, visitorSort]);

	const visitorPages = Math.max(1, Math.ceil(report.visitorCount / RECALL_REPORT_PAGE_SIZE));

	if (tab === 'overview') {
		return (
			<div className={analyticsStyles.stack}>
				<AnalyticsTrendChart
					title="Xu hướng ôn tập Active Recall theo ngày"
					points={trendPoints}
					metrics={[
						{ key: 'learners', label: 'Khách đã học', formatValue: formatNumber },
						{ key: 'sessions', label: 'Phiên học', formatValue: formatNumber },
						{
							key: 'seconds',
							label: 'Thời lượng',
							formatValue: formatDuration,
							formatAxis: formatShortDuration,
						},
						{ key: 'reveals', label: 'Mở đáp án', formatValue: formatNumber },
					]}
				/>

				<div className={analyticsStyles.twoCol}>
					<AnalyticsDistributionCard
						title="Thói quen ôn lặp lại trong kỳ"
						subtitle={`Phân bố số ngày học của ${formatNumber(totals.learners)} khách đã học`}
						total={totals.learners}
						unitLabel="khách"
						rows={[
							{
								id: '4plus',
								label: '4+ ngày (rất đều)',
								count: frequency.fourPlusDays,
								tone: 'success',
							},
							{
								id: '2to3',
								label: '2–3 ngày (có quay lại)',
								count: frequency.twoToThreeDays,
								tone: 'accent',
							},
							{
								id: '1day',
								label: '1 ngày (mới ôn 1 lần)',
								count: frequency.oneDay,
								tone: 'warning',
							},
						]}
					/>
					<AnalyticsRhythmCard
						title="Nhịp ôn tập theo Thứ & Khung giờ"
						unitLabel="phiên"
						rhythm={report.rhythm}
					/>
				</div>
			</div>
		);
	}

	if (tab === 'classes') {
		return (
			<div className={analyticsStyles.stack}>
				<section aria-labelledby="recall-class-stats">
					<h2 id="recall-class-stats" className={adminStyles.sectionTitle}>
						So sánh theo Lớp học & Nguồn truy cập
					</h2>
					<div className={adminStyles.tableWrap}>
						<table className={`${adminStyles.table} ${adminStyles.tableWide}`}>
							<thead>
								<tr>
									<th>Nguồn lớp</th>
									<th className={adminStyles.numeric}>Sĩ số</th>
									<th className={adminStyles.numeric}>Khách đã học</th>
									<th className={adminStyles.numeric}>Độ phủ ước lượng</th>
									<th className={adminStyles.numeric}>Phiên / khách</th>
									<th className={adminStyles.numeric}>Thời lượng TB</th>
									<th className={adminStyles.numeric}>Mở đáp án</th>
								</tr>
							</thead>
							<tbody>
								{report.classes.length === 0 ? (
									<tr>
										<td colSpan={7}>Chưa có dữ liệu theo lớp cho bộ lọc hiện tại.</td>
									</tr>
								) : (
									report.classes.map((row) => {
										const coveragePct =
											row.studentCount && row.studentCount > 0
												? Math.min(100, Math.round((row.learners / row.studentCount) * 100))
												: null;
										const avgSec = row.learners ? Math.round(row.seconds / row.learners) : 0;
										return (
											<tr key={row.classId || 'direct'}>
												<td className={adminStyles.wrap}>
													<Link
														href={recallReportHref(filters, {
															class: row.isDirect ? 'direct' : row.classId,
															course: row.isDirect ? filters.course : row.courseId,
															visitor: '',
															page: 1,
														})}
														className={adminStyles.sender}
													>
														{row.className}
													</Link>
													<p className={adminStyles.meta}>
														{row.isDirect ? 'Link công khai trực tiếp' : row.courseName}
													</p>
												</td>
												<td className={adminStyles.numeric}>
													{row.studentCount !== null ? formatNumber(row.studentCount) : '—'}
												</td>
												<td className={adminStyles.numeric}>
													<strong>{formatNumber(row.learners)}</strong>
													<span className="text-muted"> / {formatNumber(row.visitors)} mở</span>
												</td>
												<td className={adminStyles.numeric}>
													{coveragePct !== null ? (
														<div className={analyticsStyles.meterCell}>
															<span className={analyticsStyles.meterTrack} aria-hidden="true">
																<span
																	className={analyticsStyles.meterFill}
																	data-tone={
																		coveragePct >= 60
																			? 'success'
																			: coveragePct < 30
																				? 'warning'
																				: undefined
																	}
																	style={{ width: `${coveragePct}%` }}
																/>
															</span>
															<strong>~{coveragePct}%</strong>
														</div>
													) : (
														'—'
													)}
												</td>
												<td className={adminStyles.numeric}>
													{row.learners ? formatDecimal(row.sessions / row.learners, 1) : '—'}
												</td>
												<td className={adminStyles.numeric}>
													{row.learners ? formatDuration(avgSec) : '—'}
												</td>
												<td className={adminStyles.numeric}>{formatNumber(row.reveals)}</td>
											</tr>
										);
									})
								)}
							</tbody>
						</table>
					</div>
				</section>

				{!filters.course && report.courses.length > 0 ? (
					<section aria-labelledby="recall-course-stats">
						<h2 id="recall-course-stats" className={adminStyles.sectionTitle}>
							So sánh theo Môn học
						</h2>
						<div className={adminStyles.tableWrap}>
							<table className={`${adminStyles.table} ${adminStyles.tableMedium}`}>
								<thead>
									<tr>
										<th>Môn học</th>
										<th className={adminStyles.numeric}>Bộ công khai</th>
										<th className={adminStyles.numeric}>Khách đã học</th>
										<th className={adminStyles.numeric}>Phiên đã học</th>
										<th className={adminStyles.numeric}>Thời lượng</th>
										<th className={adminStyles.numeric}>Mở đáp án</th>
									</tr>
								</thead>
								<tbody>
									{report.courses.map((course) => (
										<tr key={course.courseId}>
											<td className={adminStyles.wrap}>
												<Link
													href={recallReportHref(filters, {
														course: course.courseId,
														class: '',
														deck: '',
														visitor: '',
														page: 1,
													})}
													className={adminStyles.sender}
												>
													{course.courseName}
												</Link>
											</td>
											<td className={adminStyles.numeric}>{formatNumber(course.deckCount)}</td>
											<td className={adminStyles.numeric}>
												<strong>{formatNumber(course.learners)}</strong>
												<span className="text-muted"> / {formatNumber(course.visitors)}</span>
											</td>
											<td className={adminStyles.numeric}>{formatNumber(course.sessions)}</td>
											<td className={adminStyles.numeric}>{formatDuration(course.seconds)}</td>
											<td className={adminStyles.numeric}>{formatNumber(course.reveals)}</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</section>
				) : null}
			</div>
		);
	}

	if (tab === 'decks') {
		const unusedCount = report.decks.filter((d) => d.isUnused).length;
		const activeCount = report.decks.length - unusedCount;
		return (
			<section aria-labelledby="recall-deck-stats">
				<div className={analyticsStyles.tableToolbar}>
					<div className={adminStyles.chips} role="group" aria-label="Lọc bộ thẻ">
						{(
							[
								['all', `Tất cả (${report.decks.length})`],
								['active', `Có lượt học (${activeCount})`],
								['unused', `Chưa có lượt (${unusedCount})`],
							] as const
						).map(([key, label]) => (
							<button
								key={key}
								type="button"
								className={adminStyles.chip}
								aria-current={deckFilter === key ? 'true' : undefined}
								onClick={() => onDeckFilterChange(key)}
							>
								{label}
							</button>
						))}
					</div>
					<p className="text-xs text-muted">
						Độ sâu ôn tập so sánh số lần mở đáp án trung bình mỗi phiên với tổng số thẻ trong bộ.
					</p>
				</div>

				<div className={adminStyles.tableWrap}>
					<table className={`${adminStyles.table} ${adminStyles.tableWide}`}>
						<caption className="sr-only">Thống kê sử dụng theo bộ thẻ Active Recall</caption>
						<thead>
							<tr>
								<th>Bộ thẻ</th>
								<th className={adminStyles.numeric}>Lượt mở</th>
								<th className={adminStyles.numeric}>Khách đã học</th>
								<th className={adminStyles.numeric}>Phiên</th>
								<th className={adminStyles.numeric}>TB thời lượng</th>
								<th className={adminStyles.numeric}>Mở đáp án / Độ sâu</th>
							</tr>
						</thead>
						<tbody>
							{filteredDecks.length === 0 ? (
								<tr>
									<td colSpan={6}>Không có bộ thẻ nào khớp bộ lọc đang chọn.</td>
								</tr>
							) : (
								filteredDecks.map((row) => {
									const avgSec = row.learners ? Math.round(row.seconds / row.learners) : 0;
									const revealsPerSession = row.sessions ? row.reveals / row.sessions : 0;
									const depthPct =
										row.cardCount > 0 && row.sessions > 0
											? Math.round((revealsPerSession / row.cardCount) * 100)
											: null;
									return (
										<tr key={row.deckId}>
											<td className={adminStyles.wrap}>
												<div className="flex flex-wrap items-center gap-2">
													<span className="font-semibold text-foreground">{row.title}</span>
													{row.isUnused ? (
														<AdminBadge tone="warning">Chưa có lượt</AdminBadge>
													) : null}
												</div>
												<p className={adminStyles.meta}>
													{row.courseName}
													{row.cardCount > 0 ? ` · ${formatNumber(row.cardCount)} thẻ` : ''}
												</p>
											</td>
											<td className={adminStyles.numeric}>{formatNumber(row.opens)}</td>
											<td className={adminStyles.numeric}>
												<strong>{formatNumber(row.learners)}</strong>
												{row.visitors > 0 ? (
													<span className="text-muted">
														{' '}
														({formatPercent(row.learners, row.visitors)})
													</span>
												) : null}
											</td>
											<td className={adminStyles.numeric}>{formatNumber(row.sessions)}</td>
											<td className={adminStyles.numeric}>
												{row.learners > 0 ? (
													<>
														<strong>{formatDuration(avgSec)}</strong>
														<span className={`${adminStyles.meta} block`}>
															Tổng {formatDuration(row.seconds)}
														</span>
													</>
												) : (
													'—'
												)}
											</td>
											<td className={adminStyles.numeric}>
												{row.sessions > 0 ? (
													<>
														<strong>{formatNumber(row.reveals)}</strong>
														<span className={`${adminStyles.meta} block`}>
															TB {formatDecimal(revealsPerSession, 1)}/phiên
															{depthPct !== null ? ` (~${depthPct}% bộ)` : ''}
														</span>
													</>
												) : (
													'—'
												)}
											</td>
										</tr>
									);
								})
							)}
						</tbody>
					</table>
				</div>
			</section>
		);
	}

	if (tab === 'arena') {
		return (
			<div className={analyticsStyles.stack}>
				<div className={`${analyticsStyles.kpiGrid} ${analyticsStyles.kpiGridFour}`}>
					<article className={analyticsStyles.kpiCard}>
						<p className={analyticsStyles.kpiLabel}>Buổi kiểm tra bài cũ</p>
						<p className={analyticsStyles.kpiValue}>{formatNumber(arena.daysPlayed)}</p>
						<p className={analyticsStyles.kpiNote}>
							{formatNumber(arena.totalTurns)} lượt gọi bài trong khoảng ngày
						</p>
					</article>
					<article className={analyticsStyles.kpiCard}>
						<p className={analyticsStyles.kpiLabel}>Tỷ lệ trả lời Đạt</p>
						<p className={analyticsStyles.kpiValue}>
							{formatPercent(arena.passCount, arena.totalTurns)}
						</p>
						<p className={analyticsStyles.kpiNote}>{formatNumber(arena.passCount)} lượt đạt</p>
					</article>
					<article className={analyticsStyles.kpiCard}>
						<p className={analyticsStyles.kpiLabel}>Tỷ lệ Chưa đạt</p>
						<p className={analyticsStyles.kpiValue}>
							{formatPercent(arena.failCount, arena.totalTurns)}
						</p>
						<p className={analyticsStyles.kpiNote}>
							{formatNumber(arena.failCount)} chưa đạt · {formatNumber(arena.skipCount)} bỏ qua
						</p>
					</article>
					<article className={analyticsStyles.kpiCard}>
						<p className={analyticsStyles.kpiLabel}>Điểm CP trung bình</p>
						<p className={analyticsStyles.kpiValue}>
							{arena.avgAward !== null ? formatDecimal(arena.avgAward, 2) : '—'}
						</p>
						<p className={analyticsStyles.kpiNote}>Trên các lượt có chấm điểm CP</p>
					</article>
				</div>

				<section aria-labelledby="recall-arena-hard">
					<h2 id="recall-arena-hard" className={adminStyles.sectionTitle}>
						Câu hỏi sinh viên hay trả lời sai nhất trên lớp
					</h2>
					<div className={adminStyles.tableWrap}>
						<table className={`${adminStyles.table} ${adminStyles.tableWide}`}>
							<thead>
								<tr>
									<th>Câu hỏi & Bộ thẻ</th>
									<th className={adminStyles.numeric}>Tổng lượt</th>
									<th className={adminStyles.numeric}>Đạt / Sai / Bỏ qua</th>
									<th className={adminStyles.numeric}>Tỷ lệ chưa đạt</th>
									<th className={adminStyles.numeric}>Tự ôn bộ thẻ (ngoài giờ)</th>
								</tr>
							</thead>
							<tbody>
								{arena.hardCards.length === 0 ? (
									<tr>
										<td colSpan={5}>
											Chưa có lượt Kiểm tra bài cũ (Arena) nào trong khoảng ngày và bộ lọc đã chọn.
										</td>
									</tr>
								) : (
									arena.hardCards.map((card, index) => (
										<tr key={card.cardId ?? `q-${index}`}>
											<td className={adminStyles.wrap}>
												<p className="font-medium text-foreground">{card.question}</p>
												<p className={adminStyles.meta}>
													{card.deckTitle || 'Thẻ đã chỉnh sửa'} · {card.courseName}
												</p>
											</td>
											<td className={adminStyles.numeric}>{formatNumber(card.totalTurns)}</td>
											<td className={adminStyles.numeric}>
												<span className="text-foreground">{card.passCount}</span> /{' '}
												<strong>{card.failCount}</strong> /{' '}
												<span className="text-muted">{card.skipCount}</span>
											</td>
											<td className={adminStyles.numeric}>
												<AdminBadge
													tone={
														card.failRate >= 50
															? 'danger'
															: card.failRate >= 25
																? 'warning'
																: 'success'
													}
												>
													{card.failRate}%
												</AdminBadge>
											</td>
											<td className={adminStyles.numeric}>
												{card.selfStudyOpens > 0 ? (
													<>
														<strong>{formatNumber(card.selfStudyOpens)}</strong> mở ·{' '}
														{formatNumber(card.selfStudyReveals)} đáp án
													</>
												) : (
													<span className="text-muted">0 lượt tự ôn</span>
												)}
											</td>
										</tr>
									))
								)}
							</tbody>
						</table>
					</div>
				</section>
			</div>
		);
	}

	return (
		<section aria-labelledby="recall-visitor-stats">
			<div className={analyticsStyles.tableToolbar}>
				<div className="flex flex-wrap items-center gap-3">
					<label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-foreground">
						<input
							type="checkbox"
							checked={onlyEngaged && hasEngagedVisitors}
							disabled={!hasEngagedVisitors}
							onChange={(event) => setOnlyEngaged(event.target.checked)}
							className="h-4 w-4 rounded border-border accent-accent"
						/>
						Chỉ hiện khách đã học (ẩn khách chỉ mở xem 0 giây)
					</label>
				</div>
				<label className="inline-flex items-center gap-2 text-xs font-semibold text-muted">
					Sắp xếp
					<select
						value={visitorSort}
						onChange={(event) => setVisitorSort(event.target.value as VisitorSort)}
						className={adminStyles.control}
					>
						<option value="recent">Truy cập gần nhất</option>
						<option value="seconds">Thời lượng giảm dần</option>
						<option value="days">Nhiều ngày học nhất</option>
						<option value="sessions">Nhiều phiên nhất</option>
					</select>
				</label>
			</div>

			<p className="mb-3 text-xs text-muted">
				Bấm vào mã khách để mở ngăn kéo lịch sử các phiên ôn tập ngay bên cạnh.
			</p>

			<div className={adminStyles.tableWrap}>
				<table className={`${adminStyles.table} ${adminStyles.tableWide}`}>
					<caption className="sr-only">Tần suất học của từng khách ẩn danh</caption>
					<thead>
						<tr>
							<th>Khách</th>
							<th>Trạng thái</th>
							<th className={adminStyles.numeric}>Ngày / Phiên</th>
							<th className={adminStyles.numeric}>Bộ thẻ · Đáp án</th>
							<th className={adminStyles.numeric}>Thời lượng</th>
							<th className={adminStyles.numeric}>Lần cuối truy cập</th>
						</tr>
					</thead>
					<tbody>
						{visibleVisitors.length === 0 ? (
							<tr>
								<td colSpan={6}>Chưa có khách nào khớp bộ lọc.</td>
							</tr>
						) : (
							visibleVisitors.map((row) => (
								<tr key={row.publicId}>
									<td>
										<Link
											scroll={false}
											className={adminStyles.sender}
											href={recallReportHref(filters, {
												visitor: row.publicId,
												historyPage: 1,
												tab: 'visitors',
											})}
										>
											{visitorLabel(row.publicId)}
										</Link>
										<p className={adminStyles.meta}>
											Đầu tiên: {formatDateTimeVi(row.firstSeenAt)}
										</p>
									</td>
									<td>
										<AdminBadge tone={row.engaged ? 'success' : 'neutral'}>
											{row.engaged ? 'Đã học' : 'Chỉ mở xem'}
										</AdminBadge>
									</td>
									<td className={adminStyles.numeric}>
										<strong>{formatNumber(row.days)}</strong> ngày · {formatNumber(row.sessions)}{' '}
										phiên
									</td>
									<td className={adminStyles.numeric}>
										{formatNumber(row.deckCount)} bộ · {formatNumber(row.reveals)} đáp án
									</td>
									<td className={adminStyles.numeric}>
										<strong>{formatDuration(row.seconds)}</strong>
									</td>
									<td className={adminStyles.numeric}>{formatDateTimeVi(row.lastSeenAt)}</td>
								</tr>
							))
						)}
					</tbody>
				</table>
			</div>

			{visitorPages > 1 ? (
				<nav aria-label="Phân trang khách" className={adminStyles.pagination}>
					<span className={adminStyles.meta}>
						Trang {filters.page} / {visitorPages} · {formatNumber(report.visitorCount)} khách
					</span>
					<div className="flex gap-2">
						{filters.page > 1 ? (
							<Link
								className={`${adminStyles.button} ${adminStyles.secondary}`}
								href={recallReportHref(filters, { page: filters.page - 1, tab: 'visitors' })}
							>
								← Trước
							</Link>
						) : null}
						{filters.page < visitorPages ? (
							<Link
								className={`${adminStyles.button} ${adminStyles.secondary}`}
								href={recallReportHref(filters, { page: filters.page + 1, tab: 'visitors' })}
							>
								Tiếp →
							</Link>
						) : null}
					</div>
				</nav>
			) : null}
		</section>
	);
}
