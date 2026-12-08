import Link from 'next/link';
import type { ReactNode } from 'react';

import { Icon } from '@/components/ui/Icon';

import { AdminIcon, type AdminIconName } from './AdminIcon';
import styles from './AdminStudio.module.css';

export function AdminPageHeader({
	eyebrow,
	title,
	badge,
	description,
	actions,
	breadcrumbs,
}: {
	eyebrow?: string;
	title: string;
	badge?: ReactNode;
	description?: ReactNode;
	actions?: ReactNode;
	breadcrumbs?: { label: string; href: string }[];
}) {
	return (
		<header className={styles.header}>
			<div className="min-w-0">
				{breadcrumbs?.length ? (
					<nav aria-label="Đường dẫn" className={styles.breadcrumb}>
						{breadcrumbs.map((item) => (
							<span key={item.href} className="inline-flex items-center gap-1">
								<Link href={item.href}>{item.label}</Link>
								<Icon name="chevron_right" size={13} className="shrink-0 opacity-45" />
							</span>
						))}
						<span aria-current="page" className="min-w-0 truncate font-medium text-foreground">
							{title}
						</span>
					</nav>
				) : null}
				{eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
				<div className="flex flex-wrap items-center gap-2.5">
					<h1 className={styles.title}>{title}</h1>
					{badge}
				</div>
				{description ? <div className={styles.description}>{description}</div> : null}
			</div>
			{actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
		</header>
	);
}

export function AdminEmptyState({
	title,
	description,
	action,
	icon = 'inbox',
}: {
	title: string;
	description?: string;
	action?: { href: string; label: string };
	icon?: AdminIconName;
}) {
	return (
		<div className={styles.empty}>
			<div className={styles.emptyIcon} aria-hidden="true">
				<AdminIcon name={icon} size={22} />
			</div>
			<p className="text-sm font-semibold text-foreground">{title}</p>
			{description ? (
				<p className="mx-auto mt-1.5 max-w-md text-xs text-foreground-secondary">{description}</p>
			) : null}
			{action ? (
				<Link href={action.href} className={`${styles.button} ${styles.primary} mt-4`}>
					{action.label}
				</Link>
			) : null}
		</div>
	);
}

export function AdminErrorState({
	title = 'Không tải được dữ liệu',
	description,
	requestId,
	onRetry,
}: {
	title?: string;
	description?: string;
	requestId?: string;
	onRetry?: () => void;
}) {
	return (
		<div role="alert" className={styles.alert}>
			<div className="min-w-0 flex-1">
				<p className="font-semibold text-foreground">{title}</p>
				{description ? (
					<p className="mt-1 text-xs text-foreground-secondary">{description}</p>
				) : null}
				{requestId ? <p className="mt-1.5 text-xs text-muted">Mã đối chiếu: {requestId}</p> : null}
			</div>
			{onRetry ? (
				<button
					type="button"
					onClick={onRetry}
					className={`${styles.button} ${styles.secondary} ${styles.buttonSm}`}
				>
					<AdminIcon name="retry" size={14} />
					Thử lại
				</button>
			) : null}
		</div>
	);
}
