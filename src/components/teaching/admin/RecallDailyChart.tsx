'use client';

import { useState } from 'react';

import type { RecallDailyRow } from '@/features/active-recall/analytics/contracts';

type Metric = 'learners' | 'sessions' | 'seconds';

function formatMetricValue(metric: Metric, raw: number) {
	if (metric === 'seconds') {
		const minutes = Math.round(raw * 10) / 10;
		return `${minutes.toLocaleString('vi-VN', { maximumFractionDigits: 1 })} phút`;
	}
	return `${Math.round(raw).toLocaleString('vi-VN')}`;
}

function shortDate(day: string) {
	const parts = day.split('-');
	return parts.length === 3 ? `${parts[2]}/${parts[1]}` : day;
}

export function RecallDailyChart({
	daily,
	start,
	end,
	metric,
	title,
}: {
	daily: RecallDailyRow[];
	start: string;
	end: string;
	metric: Metric;
	title: string;
}) {
	const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
	const values = daily.map((row) => (metric === 'seconds' ? row.seconds / 60 : row[metric]));
	const peak = values.length ? Math.max(...values) : 0;
	const max = Math.max(1, peak);
	const mid = max / 2;

	const padLeft = 34;
	const padRight = 10;
	const padTop = 10;
	const padBottom = 10;
	const width = 480;
	const height = 120;
	const plotWidth = width - padLeft - padRight;
	const plotHeight = height - padTop - padBottom;

	const coords = values.map((value, index) => {
		const x =
			values.length <= 1
				? padLeft + plotWidth / 2
				: padLeft + (index * plotWidth) / (values.length - 1);
		const y = padTop + plotHeight - (value / max) * plotHeight;
		return { x, y, value, day: daily[index]!.day };
	});

	const linePoints = coords.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(' ');
	const baselineY = padTop + plotHeight;
	const areaPath =
		coords.length > 1
			? `M ${coords[0]!.x.toFixed(1)} ${baselineY} L ${coords
					.map((point) => `${point.x.toFixed(1)} ${point.y.toFixed(1)}`)
					.join(' L ')} L ${coords[coords.length - 1]!.x.toFixed(1)} ${baselineY} Z`
			: '';

	const activePoint = hoveredIndex !== null ? coords[hoveredIndex] : null;
	const midDay = daily.length > 2 ? daily[Math.floor(daily.length / 2)]?.day : null;

	return (
		<figure className="mc-surface p-4">
			<div className="mb-2 flex items-baseline justify-between gap-2">
				<figcaption className="text-sm font-semibold text-ink">{title}</figcaption>
				<span className="text-xs font-medium text-ink-secondary tabular-nums">
					{activePoint ? (
						<span className="font-semibold text-accent">
							{shortDate(activePoint.day)}: {formatMetricValue(metric, activePoint.value)}
						</span>
					) : (
						<span>Đỉnh: {formatMetricValue(metric, peak)}</span>
					)}
				</span>
			</div>
			<svg
				viewBox={`0 0 ${width} ${height}`}
				role="img"
				aria-label={`${title} từ ${start} đến ${end}. Số liệu chi tiết ở bảng theo ngày.`}
				className="h-32 w-full text-accent"
				onMouseLeave={() => setHoveredIndex(null)}
				onMouseMove={(event) => {
					if (coords.length === 0) return;
					const rect = event.currentTarget.getBoundingClientRect();
					if (!rect.width) return;
					const svgX = ((event.clientX - rect.left) / rect.width) * width;
					let bestIndex = 0;
					let bestDist = Infinity;
					for (let i = 0; i < coords.length; i += 1) {
						const dist = Math.abs(coords[i]!.x - svgX);
						if (dist < bestDist) {
							bestDist = dist;
							bestIndex = i;
						}
					}
					setHoveredIndex(bestIndex);
				}}
			>
				{[
					{ y: padTop, label: max >= 10 ? Math.round(max) : Number(max.toFixed(1)) },
					{
						y: padTop + plotHeight / 2,
						label: mid >= 10 ? Math.round(mid) : Number(mid.toFixed(1)),
					},
					{ y: baselineY, label: 0 },
				].map((tick) => (
					<g key={tick.y}>
						<line
							x1={padLeft}
							x2={width - padRight}
							y1={tick.y}
							y2={tick.y}
							stroke="currentColor"
							strokeOpacity={tick.y === baselineY ? 0.22 : 0.1}
							strokeDasharray={tick.y === baselineY ? undefined : '3 3'}
						/>
						<text
							x={padLeft - 6}
							y={tick.y + 3.5}
							textAnchor="end"
							fill="var(--ink-tertiary)"
							fontSize="10"
						>
							{tick.label}
						</text>
					</g>
				))}
				{areaPath ? <path d={areaPath} fill="currentColor" opacity="0.12" /> : null}
				{coords.length > 1 ? (
					<polyline
						points={linePoints}
						fill="none"
						stroke="currentColor"
						strokeWidth="2.2"
						strokeLinejoin="round"
						strokeLinecap="round"
					/>
				) : null}
				{coords.length === 1 ? (
					<circle cx={coords[0]!.x} cy={coords[0]!.y} r="3.5" fill="currentColor" />
				) : null}
				{activePoint ? (
					<g>
						<line
							x1={activePoint.x}
							x2={activePoint.x}
							y1={padTop}
							y2={baselineY}
							stroke="currentColor"
							strokeOpacity="0.3"
							strokeDasharray="2 2"
						/>
						<circle
							cx={activePoint.x}
							cy={activePoint.y}
							r="4.5"
							fill="var(--paper)"
							stroke="currentColor"
							strokeWidth="2.5"
						/>
					</g>
				) : null}
			</svg>
			<div className="mt-1 flex justify-between pl-8 text-xs text-ink-tertiary tabular-nums">
				<span>{shortDate(start)}</span>
				{midDay ? <span>{shortDate(midDay)}</span> : null}
				<span>{shortDate(end)}</span>
			</div>
		</figure>
	);
}
