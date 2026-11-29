import {
	TIME_SLOT_LABELS,
	WEEKDAY_LABELS,
	formatNumber,
	formatPercent,
	type AnalyticsRhythm,
} from './format';
import styles from './Analytics.module.css';

export function AnalyticsRhythmCard({
	title = 'Nhịp học tập (giờ Việt Nam)',
	unitLabel = 'phiên',
	rhythm,
}: {
	title?: string;
	unitLabel?: string;
	rhythm: AnalyticsRhythm;
}) {
	const maxDay = Math.max(1, ...rhythm.weekdays);
	const maxSlot = Math.max(1, ...rhythm.slots);

	const peakDayIdx = rhythm.weekdays.reduce(
		(best, value, idx, arr) => (value > arr[best] ? idx : best),
		0,
	);
	const peakSlotIdx = rhythm.slots.reduce(
		(best, value, idx, arr) => (value > arr[best] ? idx : best),
		0,
	);

	return (
		<section className={styles.card} aria-label={title}>
			<div className={styles.cardHead}>
				<div>
					<h2 className={styles.cardTitle}>{title}</h2>
					<p className={styles.cardSub}>
						{rhythm.total > 0
							? `Cao điểm: ${WEEKDAY_LABELS[peakDayIdx]} · ${TIME_SLOT_LABELS[peakSlotIdx]} (${formatNumber(rhythm.total)} ${unitLabel})`
							: 'Chưa có phiên nào để tính phân bố theo thứ và khung giờ.'}
					</p>
				</div>
			</div>

			<div className={styles.rhythmSplit}>
				<div>
					<p className={styles.subLabel}>Theo thứ trong tuần</p>
					<ul className={styles.barList}>
						{WEEKDAY_LABELS.map((label, idx) => {
							const count = rhythm.weekdays[idx] ?? 0;
							return (
								<li key={label} className={`${styles.barRow} ${styles.barRowCompact}`}>
									<span className={styles.barLabel}>{label}</span>
									<span className={styles.barTrack} aria-hidden="true">
										<span
											className={styles.barFill}
											style={{ width: `${rhythm.total ? (count / maxDay) * 100 : 0}%` }}
										/>
									</span>
									<span className={styles.barValue}>
										<strong>{formatNumber(count)}</strong>
									</span>
								</li>
							);
						})}
					</ul>
				</div>

				<div>
					<p className={styles.subLabel}>Theo khung giờ</p>
					<ul className={styles.barList}>
						{TIME_SLOT_LABELS.map((label, idx) => {
							const count = rhythm.slots[idx] ?? 0;
							return (
								<li key={label} className={styles.barRow}>
									<span className={styles.barLabel}>{label}</span>
									<span className={styles.barTrack} aria-hidden="true">
										<span
											className={styles.barFill}
											style={{ width: `${rhythm.total ? (count / maxSlot) * 100 : 0}%` }}
										/>
									</span>
									<span className={styles.barValue}>
										<strong>{formatNumber(count)}</strong> · {formatPercent(count, rhythm.total)}
									</span>
								</li>
							);
						})}
					</ul>
				</div>
			</div>
		</section>
	);
}
