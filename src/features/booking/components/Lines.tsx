import type { ReactNode } from 'react';

import styles from './booking.module.css';

/** Label, dotted leader, value: the facts of one appointment. */
export default function Lines({ rows }: { rows: [label: string, value: ReactNode][] }) {
	return (
		<dl className={styles.lines}>
			{rows.map(([label, value]) => (
				<div key={label}>
					<dt>{label}</dt>
					<span className={styles.leader} aria-hidden="true" />
					<dd>{value}</dd>
				</div>
			))}
		</dl>
	);
}
