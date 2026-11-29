'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, type ReactNode } from 'react';

import { Icon } from '@/components/ui/Icon';
import styles from './Analytics.module.css';

export function AnalyticsDetailDrawer({
	open,
	title,
	subtitle,
	headingId,
	onClose,
	closeHref,
	closeLabel = 'Đóng chi tiết',
	children,
}: {
	open: boolean;
	title: string;
	subtitle?: string;
	headingId?: string;
	onClose?: () => void;
	closeHref?: string;
	closeLabel?: string;
	children: ReactNode;
}) {
	const autoId = useId();
	const titleId = headingId ?? autoId;
	const router = useRouter();
	const panelRef = useRef<HTMLElement>(null);

	useEffect(() => {
		if (!open) return;
		const previousOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		const panel = panelRef.current;
		panel?.focus();

		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key !== 'Escape') return;
			event.preventDefault();
			if (onClose) onClose();
			else if (closeHref) router.push(closeHref, { scroll: false });
		};
		document.addEventListener('keydown', onKeyDown);
		return () => {
			document.body.style.overflow = previousOverflow;
			document.removeEventListener('keydown', onKeyDown);
		};
	}, [closeHref, onClose, open, router]);

	if (!open) return null;

	const handleBackdrop = () => {
		if (onClose) onClose();
		else if (closeHref) router.push(closeHref, { scroll: false });
	};

	return (
		<div className={styles.drawerLayer} role="presentation">
			<button
				type="button"
				className={styles.drawerScrim}
				aria-label={closeLabel}
				onClick={handleBackdrop}
			/>
			<aside
				ref={panelRef}
				role="dialog"
				aria-modal="true"
				aria-labelledby={titleId}
				tabIndex={-1}
				className={styles.drawerPanel}
			>
				<header className={styles.drawerHeader}>
					<div className="min-w-0">
						<h2 id={titleId} className={styles.drawerTitle}>
							{title}
						</h2>
						{subtitle ? <p className={styles.drawerSub}>{subtitle}</p> : null}
					</div>
					{closeHref && !onClose ? (
						<Link
							href={closeHref}
							scroll={false}
							aria-label={closeLabel}
							title={closeLabel}
							className={styles.drawerClose}
						>
							<Icon name="close" size={18} />
						</Link>
					) : (
						<button
							type="button"
							onClick={onClose}
							aria-label={closeLabel}
							title={closeLabel}
							className={styles.drawerClose}
						>
							<Icon name="close" size={18} />
						</button>
					)}
				</header>
				<div className={styles.drawerBody}>{children}</div>
			</aside>
		</div>
	);
}
