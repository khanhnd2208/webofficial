'use client';

import { useId, useState } from 'react';

import { Icon } from '@/components/ui/Icon';
import styles from './Analytics.module.css';

export function AnalyticsMethodology({
	label = 'Cách tính số liệu',
	items,
}: {
	label?: string;
	items: readonly string[];
}) {
	const [open, setOpen] = useState(false);
	const panelId = useId();

	return (
		<div>
			<button
				type="button"
				className={styles.methodologyToggle}
				aria-expanded={open}
				aria-controls={panelId}
				onClick={() => setOpen((value) => !value)}
			>
				<Icon name="help" size={16} />
				<span>{label}</span>
			</button>
			{open ? (
				<section id={panelId} aria-label={label} className={`${styles.methodologyPanel} mt-3`}>
					<p className="text-sm font-semibold text-foreground">{label}</p>
					<ul className={styles.methodologyList}>
						{items.map((item) => (
							<li key={item}>{item}</li>
						))}
					</ul>
				</section>
			) : null}
		</div>
	);
}
