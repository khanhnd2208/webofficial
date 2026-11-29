import Link from 'next/link';

import { formatNumber } from './format';
import styles from './Analytics.module.css';

export type AnalyticsTabItem = {
	id: string;
	label: string;
	count?: number;
	href?: string;
};

export function AnalyticsTabs({
	tabs,
	activeId,
	onSelect,
	ariaLabel = 'Mục thống kê',
}: {
	tabs: readonly AnalyticsTabItem[];
	activeId: string;
	onSelect?: (id: string) => void;
	ariaLabel?: string;
}) {
	const interactive = typeof onSelect === 'function';

	return (
		<nav
			aria-label={ariaLabel}
			role={interactive ? 'tablist' : undefined}
			className={styles.tabsWrap}
		>
			{tabs.map((tab) => {
				const active = tab.id === activeId;
				const content = (
					<>
						<span>{tab.label}</span>
						{typeof tab.count === 'number' ? (
							<span className={styles.tabCount}>{formatNumber(tab.count)}</span>
						) : null}
					</>
				);
				if (interactive) {
					return (
						<button
							key={tab.id}
							type="button"
							role="tab"
							aria-selected={active}
							className={styles.tab}
							onClick={() => onSelect(tab.id)}
						>
							{content}
						</button>
					);
				}
				return (
					<Link
						key={tab.id}
						href={tab.href ?? '#'}
						aria-current={active ? 'page' : undefined}
						className={styles.tab}
					>
						{content}
					</Link>
				);
			})}
		</nav>
	);
}
