import Link from 'next/link';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { AdminIcon, type AdminIconName } from './AdminIcon';
import styles from './AdminStudio.module.css';
import workspaceStyles from './AdminWorkspace.module.css';

export function AdminButton({
	tone = 'primary',
	size = 'md',
	icon,
	pending,
	children,
	className = '',
	...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
	tone?: 'primary' | 'secondary' | 'quiet' | 'danger';
	size?: 'sm' | 'md';
	icon?: AdminIconName;
	pending?: boolean;
}) {
	const sizeClass = size === 'sm' ? styles.buttonSm : '';
	return (
		<button
			{...props}
			disabled={props.disabled || pending}
			aria-busy={pending || undefined}
			className={`${styles.button} ${styles[tone]} ${sizeClass} ${className}`.trim()}
		>
			{icon && <AdminIcon name={icon} size={size === 'sm' ? 14 : 15} />}
			{children}
		</button>
	);
}

export function AdminLink({
	href,
	children,
	icon,
	tone = 'secondary',
	size = 'md',
	external = false,
	className = '',
}: {
	href: string;
	children: ReactNode;
	icon?: AdminIconName;
	tone?: 'primary' | 'secondary' | 'quiet';
	size?: 'sm' | 'md';
	external?: boolean;
	className?: string;
}) {
	const sizeClass = size === 'sm' ? styles.buttonSm : '';
	return (
		<Link
			href={href}
			className={`${styles.button} ${styles[tone]} ${sizeClass} ${className}`.trim()}
			target={external ? '_blank' : undefined}
			rel={external ? 'noopener noreferrer' : undefined}
		>
			{icon && <AdminIcon name={icon} size={size === 'sm' ? 14 : 15} />}
			{children}
			{external && <span className="sr-only"> (mở tab mới)</span>}
		</Link>
	);
}

export function AdminBadge({
	children,
	tone = 'neutral',
	dot = false,
}: {
	children: ReactNode;
	tone?: 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
	dot?: boolean;
}) {
	return (
		<span className={styles.badge} data-tone={tone}>
			{dot ? <span className={styles.badgeDot} aria-hidden="true" /> : null}
			{children}
		</span>
	);
}

export function AdminStat({
	label,
	value,
	note,
	badge,
	href,
}: {
	label: string;
	value: ReactNode;
	note: string;
	badge?: ReactNode;
	href?: string;
}) {
	const body = (
		<>
			<div className={workspaceStyles.kpiTileHead}>
				<p className={workspaceStyles.kpiTileLabel}>{label}</p>
				{badge}
			</div>
			<p className={workspaceStyles.kpiTileValue}>{value}</p>
			<p className={workspaceStyles.kpiTileNote}>{note}</p>
		</>
	);
	if (href) {
		return (
			<Link href={href} className={workspaceStyles.kpiTile}>
				{body}
			</Link>
		);
	}
	return <div className={workspaceStyles.kpiTile}>{body}</div>;
}

export function AdminKpiStrip({
	columns = 4,
	ariaLabel = 'Chỉ số tổng quan',
	children,
}: {
	columns?: 3 | 4 | 5;
	ariaLabel?: string;
	children: ReactNode;
}) {
	return (
		<section aria-label={ariaLabel} className={workspaceStyles.kpiStrip} data-cols={columns}>
			{children}
		</section>
	);
}

export function AdminPagination({
	page,
	totalPages,
	totalLabel,
	previous,
	next,
}: {
	page: number;
	totalPages: number;
	totalLabel?: string;
	previous?: string;
	next?: string;
}) {
	return (
		<nav aria-label="Phân trang" className={styles.pagination}>
			<span className={styles.meta}>
				Trang {page}/{totalPages}
				{totalLabel ? ` · ${totalLabel}` : ''}
			</span>
			<div className="flex gap-2">
				{previous && (
					<AdminLink href={previous} icon="back" size="sm">
						Trước
					</AdminLink>
				)}
				{next && (
					<AdminLink href={next} size="sm">
						Sau →
					</AdminLink>
				)}
			</div>
		</nav>
	);
}

/** Bordered block with a title row: optional count on the left, one text link on the right. */
export function AdminCard({
	title,
	count,
	action,
	footer,
	children,
}: {
	title: string;
	count?: number;
	action?: { href: string; label: string };
	footer?: ReactNode;
	children: ReactNode;
}) {
	return (
		<section className={styles.card} aria-label={title}>
			<header className={styles.cardHeader}>
				<h2 className={styles.cardTitle}>
					{title}
					{count !== undefined ? (
						<span className={styles.cardCount}>{count.toLocaleString('vi-VN')}</span>
					) : null}
				</h2>
				{action ? (
					<Link href={action.href} className={styles.cardAction}>
						{action.label}
					</Link>
				) : null}
			</header>
			{children}
			{footer ? <footer className={styles.cardFooter}>{footer}</footer> : null}
		</section>
	);
}
