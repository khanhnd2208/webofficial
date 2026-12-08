import Link from 'next/link';

import styles from './AdminWorkspace.module.css';

export type AdminTabItem = {
	id: string;
	label: string;
	count?: number;
	href?: string;
};

export function AdminTabs({
	tabs,
	activeId,
	onSelect,
	ariaLabel = 'Chuyển mục',
}: {
	tabs: readonly AdminTabItem[];
	activeId: string;
	onSelect?: (id: string) => void;
	ariaLabel?: string;
}) {
	const interactive = typeof onSelect === 'function';

	return (
		<nav
			aria-label={ariaLabel}
			role={interactive ? 'tablist' : undefined}
			className={styles.tabsBar}
		>
			{tabs.map((tab) => {
				const active = tab.id === activeId;
				const content = (
					<>
						<span>{tab.label}</span>
						{typeof tab.count === 'number' ? (
							<span className={styles.tabCount}>{tab.count.toLocaleString('vi-VN')}</span>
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
							className={styles.tabItem}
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
						className={styles.tabItem}
					>
						{content}
					</Link>
				);
			})}
		</nav>
	);
}
