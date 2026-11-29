'use client';

import { useMemo, useState } from 'react';

import { GradeSummaryDownload } from './GradeSummaryDownload';

type SummaryRow = [number, string, string, string, string, 'Yes' | 'No', number, number, number];

const formatScore = new Intl.NumberFormat('vi-VN', {
	minimumFractionDigits: 2,
	maximumFractionDigits: 2,
});

export function GradeSummaryInteractive({
	classId,
	headers,
	rows,
}: {
	classId: string;
	headers: string[];
	rows: SummaryRow[];
}) {
	const [query, setQuery] = useState('');
	const [eligibilityFilter, setEligibilityFilter] = useState<'all' | 'Yes' | 'No'>('all');
	const [tutorialFilter, setTutorialFilter] = useState('all');
	const [sortBy, setSortBy] = useState<'order' | 'total_desc' | 'total_asc'>('order');

	const tutorials = useMemo(
		() => Array.from(new Set(rows.map((row) => row[4]).filter(Boolean))).sort(),
		[rows],
	);

	const stats = useMemo(() => {
		const total = rows.length;
		const eligible = rows.filter((row) => row[5] === 'Yes').length;
		const banned = total - eligible;
		const avg = (index: 6 | 7 | 8) =>
			total ? rows.reduce((sum, row) => sum + Number(row[index]), 0) / total : 0;
		return {
			total,
			eligible,
			banned,
			eligiblePct: total ? Math.round((eligible / total) * 100) : 0,
			avgAttendance: avg(6),
			avgContribution: avg(7),
			avgTotal: avg(8),
		};
	}, [rows]);

	const visibleRows = useMemo(() => {
		const q = query
			.trim()
			.toLowerCase()
			.normalize('NFD')
			.replace(/[\u0300-\u036f]/g, '')
			.replace(/đ/g, 'd');
		const filtered = rows.filter((row) => {
			if (eligibilityFilter !== 'all' && row[5] !== eligibilityFilter) return false;
			if (tutorialFilter !== 'all' && row[4] !== tutorialFilter) return false;
			if (
				q &&
				!`${row[1]} ${row[2]} ${row[3]} ${row[4]}`
					.toLowerCase()
					.normalize('NFD')
					.replace(/[\u0300-\u036f]/g, '')
					.replace(/đ/g, 'd')
					.includes(q)
			) {
				return false;
			}
			return true;
		});
		if (sortBy === 'total_desc') {
			return [...filtered].sort((a, b) => b[8] - a[8] || a[0] - b[0]);
		}
		if (sortBy === 'total_asc') {
			return [...filtered].sort((a, b) => a[8] - b[8] || a[0] - b[0]);
		}
		return filtered;
	}, [rows, query, eligibilityFilter, tutorialFilter, sortBy]);

	return (
		<section className="space-y-4 pb-5" aria-labelledby="grade-summary-heading">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h2 id="grade-summary-heading" className="text-xl font-semibold text-ink">
						Bảng tổng kết
					</h2>
					<p className="mt-0.5 text-sm text-ink-secondary">
						{rows.length} sinh viên · Thang điểm 10
					</p>
				</div>
				<GradeSummaryDownload classId={classId} />
			</div>

			<div className="teaching-kpi-strip" aria-label="Thống kê điểm tổng kết">
				<div className="teaching-kpi-card">
					<span className="teaching-kpi-label">Tổng sinh viên</span>
					<strong className="teaching-kpi-value">{stats.total}</strong>
					<span className="teaching-kpi-sub">
						{tutorials.length > 1 ? `${tutorials.length} nhóm tutorial` : 'Đang theo học'}
					</span>
				</div>
				<div className="teaching-kpi-card">
					<span className="teaching-kpi-label">Đủ điều kiện thi</span>
					<strong className="teaching-kpi-value text-accent">{stats.eligible}</strong>
					<span className="teaching-kpi-sub">{stats.eligiblePct}% tổng số sinh viên</span>
				</div>
				<div className="teaching-kpi-card">
					<span className="teaching-kpi-label">Không đủ điều kiện</span>
					<strong className={`teaching-kpi-value ${stats.banned > 0 ? 'text-error' : ''}`}>
						{stats.banned}
					</strong>
					<span className="teaching-kpi-sub">
						{stats.banned > 0 ? 'Vượt ngưỡng vắng quy định' : 'Không có sinh viên cấm thi'}
					</span>
				</div>
				<div className="teaching-kpi-card">
					<span className="teaching-kpi-label">Điểm TB tổng</span>
					<strong className="teaching-kpi-value">{formatScore.format(stats.avgTotal)}</strong>
					<span className="teaching-kpi-sub">
						CC {formatScore.format(stats.avgAttendance)} · CP{' '}
						{formatScore.format(stats.avgContribution)}
					</span>
				</div>
			</div>

			<div className="mc-surface flex flex-wrap items-center gap-2.5 p-3">
				<label className="min-w-48 flex-1 sm:max-w-xs">
					<span className="sr-only">Tìm trong bảng tổng kết</span>
					<input
						type="search"
						className="mc-input w-full"
						value={query}
						onChange={(event) => setQuery(event.target.value)}
						placeholder="Tìm MSV, họ tên hoặc lớp…"
					/>
				</label>
				<div
					className="teaching-segmented overflow-x-auto"
					role="group"
					aria-label="Lọc điều kiện thi"
				>
					{(
						[
							['all', `Tất cả ${stats.total}`],
							['Yes', `Đủ ĐK ${stats.eligible}`],
							['No', `Cấm thi ${stats.banned}`],
						] as const
					).map(([id, label]) => (
						<button
							key={id}
							type="button"
							className="mc-button shrink-0"
							data-active={eligibilityFilter === id}
							aria-pressed={eligibilityFilter === id}
							onClick={() => setEligibilityFilter(id)}
						>
							{label}
						</button>
					))}
				</div>
				{tutorials.length > 1 ? (
					<label>
						<span className="sr-only">Lọc theo tutorial</span>
						<select
							className="mc-input"
							value={tutorialFilter}
							onChange={(event) => setTutorialFilter(event.target.value)}
						>
							<option value="all">Tất cả tutorial</option>
							{tutorials.map((tut) => (
								<option key={tut} value={tut}>
									{tut}
								</option>
							))}
						</select>
					</label>
				) : null}
				<label className="ml-auto inline-flex items-center gap-1.5 text-xs text-ink-secondary">
					<span>Sắp xếp</span>
					<select
						className="mc-input"
						value={sortBy}
						onChange={(event) => setSortBy(event.target.value as typeof sortBy)}
					>
						<option value="order">Theo STT</option>
						<option value="total_desc">Tổng cao → thấp</option>
						<option value="total_asc">Tổng thấp → cao</option>
					</select>
				</label>
			</div>

			<div
				className="mc-surface overflow-hidden"
				role="region"
				tabIndex={0}
				aria-label="Bảng điểm tổng kết của lớp"
			>
				<div className="mc-grid-wrap">
					<table className="mc-grid text-center">
						<thead>
							<tr>
								{headers.map((header, column) => (
									<th key={header} scope="col" className={column === 2 ? 'text-left' : undefined}>
										<span className="normal-case">{header}</span>
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{visibleRows.length === 0 ? (
								<tr>
									<td
										colSpan={headers.length}
										className="p-8 text-center text-sm text-ink-secondary"
									>
										Không tìm thấy sinh viên phù hợp.
									</td>
								</tr>
							) : (
								visibleRows.map((row) => (
									<tr key={row[1]} data-risk={row[5] === 'No' ? 'BANNED' : 'OK'}>
										{row.map((value, column) => (
											<td
												key={headers[column]}
												className={column === 2 ? 'text-left font-medium' : 'tabular-nums'}
											>
												{column === 5 ? (
													<span
														className={
															value === 'Yes'
																? 'font-semibold text-accent'
																: 'font-semibold text-error'
														}
													>
														{value}
													</span>
												) : column === 8 ? (
													<strong>{formatScore.format(Number(value))}</strong>
												) : typeof value === 'number' && column >= 6 ? (
													formatScore.format(value)
												) : (
													value
												)}
											</td>
										))}
									</tr>
								))
							)}
						</tbody>
					</table>
				</div>
			</div>
		</section>
	);
}
