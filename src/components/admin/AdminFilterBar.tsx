import type { ReactNode } from 'react';

import { Icon } from '@/components/ui/Icon';

import styles from './AdminWorkspace.module.css';

/** Single-row Jira/Linear-style filter bar with optional inline search, facet slots, and right actions. */
export function AdminFilterBar({
	search,
	filters,
	actions,
	className = '',
}: {
	search?: {
		value: string;
		onChange: (value: string) => void;
		placeholder?: string;
		label?: string;
		name?: string;
	};
	filters?: ReactNode;
	actions?: ReactNode;
	className?: string;
}) {
	return (
		<div className={`${styles.filterBar} ${className}`.trim()}>
			{search ? (
				<div className={styles.filterSearchWrap}>
					<Icon name="search" size={15} className={styles.filterSearchIcon} />
					<input
						type="search"
						name={search.name}
						value={search.value}
						onChange={(event) => search.onChange(event.target.value)}
						placeholder={search.placeholder ?? 'Tìm kiếm…'}
						aria-label={search.label ?? search.placeholder ?? 'Tìm kiếm'}
						className={styles.filterSearchInput}
					/>
					{search.value ? (
						<button
							type="button"
							onClick={() => search.onChange('')}
							aria-label="Xóa từ khóa tìm kiếm"
							className={styles.filterSearchClear}
						>
							<Icon name="close" size={13} />
						</button>
					) : null}
				</div>
			) : null}
			{filters ? <div className={styles.filterSlot}>{filters}</div> : null}
			{actions ? <div className={styles.filterRight}>{actions}</div> : null}
		</div>
	);
}
