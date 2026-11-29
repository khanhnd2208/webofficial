import Link from 'next/link';
import { routes } from '@/config/routes';
import type {
	RecallReport,
	RecallReportFilters,
} from '@/features/active-recall/analytics/contracts';
import { RECALL_REPORT_PAGE_SIZE } from '@/features/active-recall/analytics/contracts';
import { RecallDailyChart } from './RecallDailyChart';
import { TeachingAppHeader } from './TeachingAppHeader';

export function recallReportHref(
	filters: RecallReportFilters,
	overrides: Partial<RecallReportFilters> = {},
) {
	const values = { ...filters, ...overrides };
	const query = new URLSearchParams(
		Object.entries(values)
			.filter(([, value]) => value !== '')
			.map(([key, value]) => [key, String(value)]),
	);
	return `${routes.mySpaceTeachingRecallAnalytics}?${query}`;
}

function duration(seconds: number) {
	if (seconds < 60) return `${seconds} giây`;
	const minutes = Math.floor(seconds / 60);
	return minutes < 60 ? `${minutes} phút` : `${Math.floor(minutes / 60)} giờ ${minutes % 60} phút`;
}

function date(value: string) {
	return new Date(value).toLocaleString('vi-VN', {
		timeZone: 'Asia/Ho_Chi_Minh',
		dateStyle: 'short',
		timeStyle: 'short',
	});
}

function label(id: string) {
	return `Khách ${id.slice(0, 8)}`;
}

function Pagination({
	report,
	count,
	history = false,
}: {
	report: RecallReport;
	count: number;
	history?: boolean;
}) {
	const current = history ? report.filters.historyPage : report.filters.page;
	const pages = Math.max(1, Math.ceil(count / RECALL_REPORT_PAGE_SIZE));
	const key = history ? 'historyPage' : 'page';
	return (
		<nav
			aria-label={history ? 'Phân trang lịch sử' : 'Phân trang khách'}
			className="mt-3 flex flex-wrap items-center justify-between gap-3 text-xs text-ink-secondary"
		>
			<span className="tabular-nums">
				Trang {current} / {pages} · {count} {history ? 'phiên' : 'khách'}
			</span>
			<div className="flex items-center gap-2">
				{current > 1 ? (
					<Link
						className="teaching-icon-button min-h-9 px-3 text-xs font-semibold text-ink"
						href={recallReportHref(report.filters, { [key]: current - 1 })}
					>
						← Trước
					</Link>
				) : null}
				{current < pages ? (
					<Link
						className="teaching-icon-button min-h-9 px-3 text-xs font-semibold text-ink"
						href={recallReportHref(report.filters, { [key]: current + 1 })}
					>
						Tiếp →
					</Link>
				) : null}
			</div>
		</nav>
	);
}

const tableClass =
	'w-full text-left text-sm [&_thead_th]:bg-surface-sunken [&_thead_th]:text-xs [&_thead_th]:font-semibold [&_thead_th]:text-ink-secondary [&_th]:whitespace-nowrap [&_th]:border-b [&_th]:border-mc-rule [&_th]:px-3.5 [&_th]:py-2.5 [&_td]:border-b [&_td]:border-mc-rule [&_td]:px-3.5 [&_td]:py-2.5 [&_tbody_tr:last-child_td]:border-b-0 [&_tbody_tr:hover]:bg-surface-hover/65';

export function RecallAnalyticsReport({ report }: { report: RecallReport }) {
	const { filters, totals, options } = report;
	const engagementRate = totals.visitors
		? Math.round((totals.learners / totals.visitors) * 100)
		: 0;
	const maxDeckSessions = Math.max(1, ...report.decks.map((row) => row.sessions));

	return (
		<div className="mx-auto max-w-6xl space-y-6 py-6 sm:py-8">
			<TeachingAppHeader
				backHref={routes.mySpaceTeaching}
				backLabel="Quản lý giảng dạy"
				eyebrow="Active Recall"
				title="Thống kê Active Recall"
				description="Theo dõi lượt học, thời gian ôn tập và tần suất quay lại theo môn, lớp và bộ thẻ."
			/>

			<div className="mc-surface space-y-4 p-4 sm:p-5">
				<div className="flex flex-wrap items-center justify-between gap-2 border-b border-mc-rule pb-3">
					<span className="text-xs font-semibold text-ink-secondary">Bộ lọc báo cáo</span>
					<nav aria-label="Khoảng ngày nhanh" className="teaching-segmented overflow-x-auto">
						{[7, 30, 90, 365].map((days) => {
							const end = report.today;
							const start = new Date(Date.parse(end) - (days - 1) * 86_400_000)
								.toISOString()
								.slice(0, 10);
							const isActive = filters.start === start && filters.end === end;
							return (
								<Link
									key={days}
									href={recallReportHref(filters, { start, end, page: 1, historyPage: 1 })}
									aria-current={isActive ? 'page' : undefined}
									data-active={isActive}
									className="teaching-segmented-btn inline-flex items-center"
								>
									{days} ngày
								</Link>
							);
						})}
					</nav>
				</div>

				<form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
					{(
						[
							['course', 'Môn học', options.courses],
							[
								'class',
								'Nguồn lớp',
								[{ id: 'direct', name: 'Không qua link lớp' }, ...options.classes],
							],
							['deck', 'Bộ thẻ', options.decks],
						] as const
					).map(([name, title, items]) => (
						<label
							key={name}
							className="grid gap-1 text-xs font-semibold text-ink-secondary lg:col-span-2"
						>
							<span>{title}</span>
							<select
								name={name}
								defaultValue={filters[name]}
								className="mc-input w-full min-w-0 font-normal text-ink"
							>
								<option value="">Tất cả</option>
								{items.map((item) => (
									<option key={item.id} value={item.id}>
										{item.name}
									</option>
								))}
							</select>
						</label>
					))}
					<label className="grid gap-1 text-xs font-semibold text-ink-secondary lg:col-span-2">
						<span>Từ ngày</span>
						<input
							required
							type="date"
							name="start"
							defaultValue={filters.start}
							className="mc-input w-full font-normal text-ink"
						/>
					</label>
					<label className="grid gap-1 text-xs font-semibold text-ink-secondary lg:col-span-2">
						<span>Đến ngày</span>
						<input
							required
							type="date"
							name="end"
							defaultValue={filters.end}
							className="mc-input w-full font-normal text-ink"
						/>
					</label>
					<div className="flex items-end justify-end gap-2 lg:col-span-2">
						{filters.course || filters.class || filters.deck ? (
							<Link
								href={recallReportHref(filters, {
									course: '',
									class: '',
									deck: '',
									visitor: '',
									page: 1,
									historyPage: 1,
								})}
								className="teaching-icon-button min-h-10 px-3 text-xs font-semibold"
							>
								Đặt lại
							</Link>
						) : null}
						<button
							type="submit"
							className="inline-flex min-h-10 flex-1 items-center justify-center rounded-[var(--mc-r-sm)] bg-ink px-4 text-xs font-semibold text-paper transition-colors hover:bg-accent-hover sm:flex-none"
						>
							Xem thống kê
						</button>
					</div>
					{filters.visitor ? <input type="hidden" name="visitor" value={filters.visitor} /> : null}
				</form>
			</div>

			<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{[
					{
						title: 'Khách truy cập',
						value: totals.visitors.toLocaleString('vi-VN'),
						sub: `${totals.opens.toLocaleString('vi-VN')} lượt mở bộ thẻ`,
					},
					{
						title: 'Khách đã học',
						value: totals.learners.toLocaleString('vi-VN'),
						sub: `${engagementRate}% khách có tương tác học`,
					},
					{
						title: 'Phiên đã học',
						value: totals.sessions.toLocaleString('vi-VN'),
						sub: `${totals.reveals.toLocaleString('vi-VN')} lượt mở đáp án`,
					},
					{
						title: 'Thời gian học ghi nhận',
						value: duration(totals.seconds),
						sub:
							totals.sessions > 0
								? `TB ${duration(Math.round(totals.seconds / totals.sessions))} / phiên`
								: 'Chưa có phiên học',
					},
					{
						title: 'Khách quay lại',
						value: totals.returning.toLocaleString('vi-VN'),
						sub: 'Đã học từ trước khoảng đang xem',
					},
					{
						title: 'Phiên / khách đã học',
						value: totals.sessionsPerLearner.toLocaleString('vi-VN', {
							maximumFractionDigits: 1,
						}),
						sub: 'Tần suất ôn tập trung bình',
					},
				].map((card) => (
					<div key={card.title} className="teaching-kpi-card">
						<span className="teaching-kpi-label">{card.title}</span>
						<strong className="teaching-kpi-value">{card.value}</strong>
						<span className="teaching-kpi-sub">{card.sub}</span>
					</div>
				))}
			</div>

			{totals.visitors === 0 ? (
				<p role="status" className="mc-surface p-5 text-sm text-ink-secondary">
					Chưa có lượt sử dụng trong khoảng ngày và bộ lọc đã chọn. Dữ liệu bắt đầu được ghi nhận từ
					khi tính năng được triển khai.
				</p>
			) : null}

			<div className="grid gap-3 md:grid-cols-3">
				<RecallDailyChart
					daily={report.daily}
					start={filters.start}
					end={filters.end}
					metric="learners"
					title="Khách đã học theo ngày"
				/>
				<RecallDailyChart
					daily={report.daily}
					start={filters.start}
					end={filters.end}
					metric="sessions"
					title="Phiên học theo ngày"
				/>
				<RecallDailyChart
					daily={report.daily}
					start={filters.start}
					end={filters.end}
					metric="seconds"
					title="Thời gian học theo ngày (phút)"
				/>
			</div>

			<p className="text-xs text-ink-secondary">
				Ngày tính theo giờ Việt Nam. Một phiên có thao tác học ở nhiều ngày được tính ở mỗi ngày
				tương ứng; tổng theo ngày có thể lớn hơn số phiên duy nhất của cả khoảng.
			</p>

			<details className="mc-surface overflow-hidden">
				<summary className="min-h-11 cursor-pointer px-4 py-3 text-sm font-semibold text-ink hover:bg-surface-hover/60">
					Số liệu chi tiết theo ngày ({report.daily.length} ngày)
				</summary>
				<div className="overflow-x-auto border-t border-mc-rule">
					<table className={tableClass}>
						<caption className="sr-only">Số liệu Active Recall theo ngày</caption>
						<thead>
							<tr>
								<th>Ngày</th>
								<th className="text-right">Lượt mở</th>
								<th className="text-right">Khách đã học</th>
								<th className="text-right">Phiên đã học</th>
								<th className="text-right">Thời gian</th>
							</tr>
						</thead>
						<tbody>
							{report.daily.map((row) => (
								<tr key={row.day}>
									<td className="tabular-nums font-medium">{row.day}</td>
									<td className="text-right tabular-nums">{row.opens}</td>
									<td className="text-right tabular-nums">{row.learners}</td>
									<td className="text-right tabular-nums">{row.sessions}</td>
									<td className="text-right tabular-nums">{duration(row.seconds)}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</details>

			<section aria-labelledby="recall-deck-stats">
				<div className="mb-3 flex items-baseline justify-between gap-2">
					<h2 id="recall-deck-stats" className="text-base font-semibold text-ink">
						Sử dụng theo bộ thẻ
					</h2>
					<span className="text-xs text-ink-secondary tabular-nums">
						{report.decks.length} bộ thẻ
					</span>
				</div>
				<div className="mc-surface overflow-x-auto">
					<table className={tableClass}>
						<caption className="sr-only">Thống kê bộ thẻ</caption>
						<thead>
							<tr>
								<th>Bộ thẻ</th>
								<th className="text-right">Lượt mở</th>
								<th className="text-right">Khách đã học</th>
								<th className="text-right">Phiên đã học</th>
								<th className="text-right">Thời gian</th>
								<th className="text-right">Mở đáp án</th>
							</tr>
						</thead>
						<tbody>
							{report.decks.length ? (
								report.decks.map((row) => {
									const share = Math.round((row.sessions / maxDeckSessions) * 100);
									return (
										<tr key={row.deckId}>
											<td>
												<p className="font-semibold text-ink">{row.title}</p>
												<p className="text-xs text-ink-secondary">{row.courseName}</p>
											</td>
											<td className="text-right tabular-nums">{row.opens}</td>
											<td className="text-right tabular-nums">{row.learners}</td>
											<td className="text-right tabular-nums">
												<div className="inline-flex min-w-20 flex-col items-end gap-1">
													<span className="font-semibold text-ink">{row.sessions}</span>
													<span className="teaching-progress-track max-w-20" aria-hidden="true">
														<span
															className="teaching-progress-fill block"
															style={{ width: `${share}%` }}
														/>
													</span>
												</div>
											</td>
											<td className="text-right tabular-nums">{duration(row.seconds)}</td>
											<td className="text-right tabular-nums">{row.reveals}</td>
										</tr>
									);
								})
							) : (
								<tr>
									<td colSpan={6} className="p-6 text-center text-sm text-ink-secondary">
										Chưa có dữ liệu bộ thẻ trong khoảng đã chọn.
									</td>
								</tr>
							)}
						</tbody>
					</table>
				</div>
			</section>

			<section aria-labelledby="recall-visitor-stats">
				<div className="mb-3 flex items-baseline justify-between gap-2">
					<h2 id="recall-visitor-stats" className="text-base font-semibold text-ink">
						Khách ẩn danh
					</h2>
					<span className="text-xs text-ink-secondary tabular-nums">
						{report.visitorCount} khách · bấm vào mã khách để xem lịch sử phiên
					</span>
				</div>
				<div className="mc-surface overflow-x-auto">
					<table className={tableClass}>
						<caption className="sr-only">Tần suất học của từng khách</caption>
						<thead>
							<tr>
								<th>Khách</th>
								<th>Lần đầu truy cập</th>
								<th>Lần cuối truy cập</th>
								<th className="text-right">Ngày học</th>
								<th className="text-right">Phiên đã học</th>
								<th className="text-right">Thời gian</th>
							</tr>
						</thead>
						<tbody>
							{report.visitors.length ? (
								report.visitors.map((row) => {
									const isSelected = filters.visitor === row.publicId;
									return (
										<tr
											key={row.publicId}
											className={isSelected ? 'bg-accent-subtle/65' : undefined}
										>
											<td>
												<Link
													className="font-mono text-xs font-semibold text-accent underline underline-offset-2"
													href={recallReportHref(filters, {
														visitor: row.publicId,
														historyPage: 1,
													})}
												>
													{label(row.publicId)}
												</Link>
											</td>
											<td className="tabular-nums text-xs text-ink-secondary">
												{date(row.firstSeenAt)}
											</td>
											<td className="tabular-nums text-xs text-ink-secondary">
												{date(row.lastSeenAt)}
											</td>
											<td className="text-right tabular-nums">{row.days}</td>
											<td className="text-right tabular-nums font-semibold">{row.sessions}</td>
											<td className="text-right tabular-nums">{duration(row.seconds)}</td>
										</tr>
									);
								})
							) : (
								<tr>
									<td colSpan={6} className="p-6 text-center text-sm text-ink-secondary">
										Chưa có lượt truy cập nào.
									</td>
								</tr>
							)}
						</tbody>
					</table>
				</div>
				<Pagination report={report} count={report.visitorCount} />
			</section>

			{filters.visitor ? (
				<section
					aria-labelledby="recall-history"
					className="mc-surface space-y-3 border-accent/35 p-5"
				>
					<div className="flex flex-wrap items-center justify-between gap-3">
						<h2 id="recall-history" className="text-base font-semibold text-ink">
							Lịch sử {label(filters.visitor)}
						</h2>
						<Link
							href={recallReportHref(filters, { visitor: '', historyPage: 1 })}
							className="teaching-icon-button min-h-8 px-3 text-xs font-semibold"
						>
							Đóng lịch sử
						</Link>
					</div>
					{!report.history.length ? (
						<p className="text-sm text-ink-secondary">
							Không có phiên phù hợp với bộ lọc đang chọn.
						</p>
					) : null}
					<div className="grid gap-3 md:grid-cols-2">
						{report.history.map((row) => (
							<article
								key={row.sessionId}
								className="rounded-[var(--mc-r-sm)] border border-mc-rule bg-surface-sunken/40 p-4"
							>
								<div className="flex flex-wrap items-center justify-between gap-2">
									<p className="text-xs font-semibold text-ink tabular-nums">
										{date(row.startedAt)} → {date(row.lastActivityAt)}
									</p>
									<span
										className="teaching-status text-xs"
										data-tone={row.engaged ? 'ok' : 'muted'}
									>
										{row.engaged ? 'Đã học' : 'Chỉ mở xem'} · {duration(row.seconds)}
									</span>
								</div>
								<p className="mt-2 text-sm font-medium text-ink">Bộ thẻ: {row.decks.join(' · ')}</p>
								<p className="mt-1 text-xs text-ink-secondary">Nguồn: {row.classes.join(' · ')}</p>
							</article>
						))}
					</div>
					<Pagination report={report} count={report.historyCount} history />
				</section>
			) : null}

			<p className="text-xs leading-relaxed text-ink-secondary">
				Mã khách đại diện cho một trình duyệt. Đổi thiết bị, dùng chế độ ẩn danh hoặc xóa cookie có
				thể tạo mã mới. Nguồn lớp phản ánh đường dẫn truy cập, không xác nhận thành viên lớp. Thời
				gian là ước lượng hoạt động; mất mạng hoặc đóng trang đột ngột có thể làm thiếu dữ liệu.
				Khách quay lại là khách đã học trước khoảng ngày đang xem, với cùng bộ lọc.
			</p>
		</div>
	);
}
