'use client';

import { useId, useMemo, useState } from 'react';

import adminStyles from '@/components/admin/AdminStudio.module.css';
import { formatDayVi, formatShortDayVi } from './format';
import styles from './Analytics.module.css';

export type TrendPoint = {
	day: string;
	values: Record<string, number>;
};

export type TrendMetricOption = {
	key: string;
	label: string;
	formatValue: (value: number) => string;
	formatAxis?: (value: number) => string;
};

const SVG_WIDTH = 720;
const SVG_HEIGHT = 220;
const PAD = { top: 16, right: 16, bottom: 32, left: 56 };
const PLOT_W = SVG_WIDTH - PAD.left - PAD.right;
const PLOT_H = SVG_HEIGHT - PAD.top - PAD.bottom;

export function AnalyticsTrendChart({
	title,
	points,
	metrics,
	defaultMetricKey,
	emptyNote = 'Chưa có hoạt động nào trong khoảng ngày đã chọn.',
}: {
	title: string;
	points: TrendPoint[];
	metrics: TrendMetricOption[];
	defaultMetricKey?: string;
	emptyNote?: string;
}) {
	const headingId = useId();
	const [metricKey, setMetricKey] = useState(defaultMetricKey ?? metrics[0]?.key ?? '');
	const [view, setView] = useState<'chart' | 'table'>('chart');
	const [activeIndex, setActiveIndex] = useState<number | null>(null);

	const activeMetric = metrics.find((m) => m.key === metricKey) ?? metrics[0];
	const series = useMemo(() => {
		if (!activeMetric) return [];
		return points.map((point) => ({
			day: point.day,
			value: point.values[activeMetric.key] ?? 0,
			all: point.values,
		}));
	}, [activeMetric, points]);

	const { maxValue, activeDays, peakPoint, totalValue } = useMemo(() => {
		let max = 0;
		let active = 0;
		let sum = 0;
		let peak: (typeof series)[number] | null = null;
		for (const item of series) {
			sum += item.value;
			if (item.value > 0) active += 1;
			if (item.value > max) {
				max = item.value;
				peak = item;
			}
		}
		return { maxValue: max, activeDays: active, peakPoint: peak, totalValue: sum };
	}, [series]);

	const xTickIndices = useMemo(() => {
		if (series.length === 0) return [];
		if (series.length === 1) return [0];
		const targetTicks = Math.min(series.length, 6);
		const step = (series.length - 1) / (targetTicks - 1);
		const unique = new Set<number>();
		for (let i = 0; i < targetTicks; i += 1) unique.add(Math.round(i * step));
		return [...unique];
	}, [series.length]);

	if (!activeMetric) return null;

	const safeMax = Math.max(1, maxValue);
	const useBars = series.length <= 35;
	const hovered =
		activeIndex !== null && series[activeIndex]
			? series[activeIndex]
			: (peakPoint ?? series.at(-1));
	const axisFormat = activeMetric.formatAxis ?? activeMetric.formatValue;

	const xOf = (index: number) => {
		if (series.length <= 1) return PAD.left + PLOT_W / 2;
		return PAD.left + (index / (series.length - 1)) * PLOT_W;
	};
	const yOf = (value: number) => PAD.top + PLOT_H - (value / safeMax) * PLOT_H;

	const linePoints = series.map((item, idx) => `${xOf(idx)},${yOf(item.value)}`).join(' ');
	const areaPath =
		series.length > 1
			? `M ${xOf(0)},${PAD.top + PLOT_H} L ${series
					.map((item, idx) => `${xOf(idx)},${yOf(item.value)}`)
					.join(' L ')} L ${xOf(series.length - 1)},${PAD.top + PLOT_H} Z`
			: '';

	const slotWidth = series.length > 0 ? PLOT_W / series.length : PLOT_W;
	const barWidth = Math.max(4, Math.min(28, slotWidth * 0.68));
	const barX = (index: number) => PAD.left + index * slotWidth + (slotWidth - barWidth) / 2;
	const barCenter = (index: number) => PAD.left + index * slotWidth + slotWidth / 2;

	return (
		<section className={styles.card} aria-labelledby={headingId}>
			<div className={styles.cardHead}>
				<div>
					<h2 id={headingId} className={styles.cardTitle}>
						{title}
					</h2>
					<p className={styles.cardSub}>
						{activeDays}/{series.length} ngày có hoạt động
						{peakPoint
							? ` · Đỉnh: ${formatDayVi(peakPoint.day)} (${activeMetric.formatValue(peakPoint.value)})`
							: ''}
					</p>
				</div>
				<div className={styles.chartControls}>
					{metrics.length > 1 ? (
						<div className={styles.segmented} role="group" aria-label="Chọn chỉ số biểu đồ">
							{metrics.map((metric) => (
								<button
									key={metric.key}
									type="button"
									className={styles.segBtn}
									aria-pressed={metric.key === activeMetric.key}
									onClick={() => setMetricKey(metric.key)}
								>
									{metric.label}
								</button>
							))}
						</div>
					) : null}
					<div className={styles.segmented} role="group" aria-label="Chế độ hiển thị">
						<button
							type="button"
							className={styles.segBtn}
							aria-pressed={view === 'chart'}
							onClick={() => setView('chart')}
						>
							Biểu đồ
						</button>
						<button
							type="button"
							className={styles.segBtn}
							aria-pressed={view === 'table'}
							onClick={() => setView('table')}
						>
							Bảng ngày
						</button>
					</div>
				</div>
			</div>

			{totalValue === 0 && view === 'chart' ? (
				<p className="rounded-lg border border-border bg-background px-4 py-6 text-center text-sm text-muted">
					{emptyNote}
				</p>
			) : view === 'chart' ? (
				<>
					{hovered ? (
						<div className={styles.chartTooltip} aria-live="polite">
							<span className={styles.chartTooltipDate}>
								{activeIndex === null && peakPoint ? 'Ngày đỉnh · ' : ''}
								{formatDayVi(hovered.day)}
							</span>
							<div className={styles.chartTooltipMetrics}>
								{metrics.map((metric) => (
									<span key={metric.key}>
										{metric.label}:{' '}
										<strong>{metric.formatValue(hovered.all[metric.key] ?? 0)}</strong>
									</span>
								))}
							</div>
						</div>
					) : null}

					<div className={styles.chartSvgWrap}>
						<svg
							viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
							role="img"
							aria-label={`${title} — ${activeMetric.label}, ${series.length} ngày`}
							className={styles.chartSvg}
							onMouseLeave={() => setActiveIndex(null)}
						>
							{[0, 0.5, 1].map((ratio) => {
								const y = PAD.top + PLOT_H - ratio * PLOT_H;
								const tickValue = Math.round(safeMax * ratio);
								return (
									<g key={ratio}>
										<line
											x1={PAD.left}
											x2={SVG_WIDTH - PAD.right}
											y1={y}
											y2={y}
											className={ratio === 0 ? styles.chartAxisLine : styles.chartGridLine}
										/>
										<text
											x={PAD.left - 8}
											y={y + 4}
											textAnchor="end"
											className={styles.chartAxisText}
										>
											{axisFormat(tickValue)}
										</text>
									</g>
								);
							})}

							{useBars ? (
								series.map((item, idx) => {
									const height = item.value > 0 ? Math.max(3, (item.value / safeMax) * PLOT_H) : 2;
									const y = PAD.top + PLOT_H - height;
									const isSelected = activeIndex === idx;
									return (
										<g key={item.day}>
											<rect
												x={barX(idx)}
												y={y}
												width={barWidth}
												height={height}
												rx={3}
												className={item.value > 0 ? styles.chartBar : styles.chartBarEmpty}
												data-active={isSelected ? 'true' : undefined}
											/>
											<rect
												x={PAD.left + idx * slotWidth}
												y={PAD.top}
												width={slotWidth}
												height={PLOT_H}
												className={styles.chartHit}
												tabIndex={0}
												aria-label={`${formatDayVi(item.day)}: ${activeMetric.formatValue(item.value)}`}
												onMouseEnter={() => setActiveIndex(idx)}
												onFocus={() => setActiveIndex(idx)}
											/>
										</g>
									);
								})
							) : (
								<>
									{areaPath ? <path d={areaPath} className={styles.chartArea} /> : null}
									{series.length > 1 ? (
										<polyline points={linePoints} className={styles.chartLine} />
									) : null}
									{activeIndex !== null && series[activeIndex] ? (
										<>
											<line
												x1={xOf(activeIndex)}
												x2={xOf(activeIndex)}
												y1={PAD.top}
												y2={PAD.top + PLOT_H}
												className={styles.chartGuide}
											/>
											<circle
												cx={xOf(activeIndex)}
												cy={yOf(series[activeIndex].value)}
												r={4.5}
												className={styles.chartDotActive}
											/>
										</>
									) : null}
									{series.map((item, idx) => {
										const cx = xOf(idx);
										const hitW = Math.max(4, PLOT_W / Math.max(1, series.length));
										return (
											<rect
												key={item.day}
												x={cx - hitW / 2}
												y={PAD.top}
												width={hitW}
												height={PLOT_H}
												className={styles.chartHit}
												tabIndex={0}
												aria-label={`${formatDayVi(item.day)}: ${activeMetric.formatValue(item.value)}`}
												onMouseEnter={() => setActiveIndex(idx)}
												onFocus={() => setActiveIndex(idx)}
											/>
										);
									})}
								</>
							)}

							{xTickIndices.map((idx) => {
								const item = series[idx];
								if (!item) return null;
								const x = useBars ? barCenter(idx) : xOf(idx);
								return (
									<text
										key={item.day}
										x={x}
										y={SVG_HEIGHT - 8}
										textAnchor="middle"
										className={styles.chartAxisText}
									>
										{formatShortDayVi(item.day)}
									</text>
								);
							})}
						</svg>
					</div>
				</>
			) : (
				<div className={adminStyles.tableWrap}>
					<table className={`${adminStyles.table} ${adminStyles.tableMedium}`}>
						<caption className="sr-only">Chi tiết theo ngày (giờ Việt Nam)</caption>
						<thead>
							<tr>
								<th>Ngày</th>
								{metrics.map((metric) => (
									<th key={metric.key} className={adminStyles.numeric}>
										{metric.label}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{[...points].reverse().map((row) => (
								<tr key={row.day}>
									<td>{formatDayVi(row.day)}</td>
									{metrics.map((metric) => (
										<td key={metric.key} className={adminStyles.numeric}>
											{metric.formatValue(row.values[metric.key] ?? 0)}
										</td>
									))}
								</tr>
							))}
						</tbody>
					</table>
				</div>
			)}
		</section>
	);
}
