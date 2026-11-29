import type { ReactNode } from 'react';

import { computeDelta } from './format';
import styles from './Analytics.module.css';

export type AnalyticsKpiItem = {
	id: string;
	label: string;
	value: ReactNode;
	note: string;
	current?: number;
	previous?: number;
	/** Optional custom title for delta tooltip, e.g. "So với 30 ngày trước". */
	compareLabel?: string;
};

export function AnalyticsKpiCard({
	label,
	value,
	note,
	current,
	previous,
	compareLabel = 'So với kỳ liền trước',
}: Omit<AnalyticsKpiItem, 'id'>) {
	const delta =
		typeof current === 'number' && typeof previous === 'number'
			? computeDelta(current, previous)
			: null;
	const arrow = delta?.direction === 'up' ? '▲' : delta?.direction === 'down' ? '▼' : '•';

	return (
		<article className={styles.kpiCard}>
			<div className={styles.kpiHead}>
				<p className={styles.kpiLabel}>{label}</p>
				{delta ? (
					<span
						className={styles.delta}
						data-direction={delta.direction}
						title={`${compareLabel}: ${delta.label}`}
					>
						<span aria-hidden="true">{arrow}</span>
						{delta.label}
					</span>
				) : null}
			</div>
			<p className={styles.kpiValue}>{value}</p>
			<p className={styles.kpiNote}>{note}</p>
		</article>
	);
}

export function AnalyticsKpiGrid({
	items,
	columns = 4,
	ariaLabel = 'Chỉ số tổng quan',
}: {
	items: AnalyticsKpiItem[];
	columns?: 4 | 5;
	ariaLabel?: string;
}) {
	return (
		<section
			aria-label={ariaLabel}
			className={`${styles.kpiGrid} ${columns === 5 ? styles.kpiGridFive : styles.kpiGridFour}`}
		>
			{items.map(({ id, ...item }) => (
				<AnalyticsKpiCard key={id} {...item} />
			))}
		</section>
	);
}
