import Link from 'next/link';

import { Icon, type IconName } from '@/components/ui/Icon';
import styles from './Analytics.module.css';

export type AnalyticsInsightTone = 'info' | 'warning' | 'danger' | 'success';

export type AnalyticsInsight = {
	id: string;
	tone: AnalyticsInsightTone;
	title: string;
	detail: string;
	action?: { label: string; href?: string; onClick?: () => void };
};

const TONE_ICON: Record<AnalyticsInsightTone, IconName> = {
	info: 'info',
	warning: 'warning',
	danger: 'error',
	success: 'check_circle',
};

export function AnalyticsInsights({
	items,
	ariaLabel = 'Điểm đáng chú ý',
}: {
	items: AnalyticsInsight[];
	ariaLabel?: string;
}) {
	if (!items.length) return null;
	const visible = items.slice(0, 3);
	return (
		<section
			aria-label={ariaLabel}
			className={styles.insightGrid}
			data-count={String(visible.length)}
		>
			{visible.map((item) => (
				<article key={item.id} className={styles.insightCard} data-tone={item.tone}>
					<div>
						<p className={styles.insightTitle}>
							<Icon name={TONE_ICON[item.tone]} size={16} />
							<span>{item.title}</span>
						</p>
						<p className={`${styles.insightDetail} mt-1`}>{item.detail}</p>
					</div>
					{item.action ? (
						item.action.href ? (
							<Link href={item.action.href} className={styles.insightAction}>
								{item.action.label} →
							</Link>
						) : (
							<button type="button" onClick={item.action.onClick} className={styles.insightAction}>
								{item.action.label} →
							</button>
						)
					) : null}
				</article>
			))}
		</section>
	);
}
