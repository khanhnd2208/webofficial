import { formatNumber, formatPercent } from './format';
import styles from './Analytics.module.css';

export type DistributionRow = {
	id: string;
	label: string;
	count: number;
	tone?: 'accent' | 'success' | 'warning' | 'danger' | 'muted';
	note?: string;
};

export function AnalyticsDistributionCard({
	title,
	subtitle,
	rows,
	total,
	unitLabel = 'người',
}: {
	title: string;
	subtitle?: string;
	rows: DistributionRow[];
	total?: number;
	unitLabel?: string;
}) {
	const denominator = total ?? rows.reduce((sum, row) => sum + row.count, 0);
	const maxCount = Math.max(1, ...rows.map((row) => row.count));

	return (
		<section className={styles.card} aria-label={title}>
			<div className={styles.cardHead}>
				<div>
					<h2 className={styles.cardTitle}>{title}</h2>
					{subtitle ? <p className={styles.cardSub}>{subtitle}</p> : null}
				</div>
			</div>
			<ul className={styles.barList}>
				{rows.map((row) => (
					<li key={row.id} className={styles.barRow}>
						<span className={styles.barLabel} title={row.note ?? row.label}>
							{row.label}
						</span>
						<span className={styles.barTrack} aria-hidden="true">
							<span
								className={styles.barFill}
								data-tone={row.tone}
								style={{ width: `${denominator ? (row.count / maxCount) * 100 : 0}%` }}
							/>
						</span>
						<span className={styles.barValue}>
							<strong>{formatNumber(row.count)}</strong> {unitLabel} ·{' '}
							{formatPercent(row.count, denominator)}
						</span>
					</li>
				))}
			</ul>
		</section>
	);
}
