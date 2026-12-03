'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, type ReactNode } from 'react';

import { Icon } from '@/components/ui/Icon';

import styles from './AdminWorkspace.module.css';

/** Unified Notion-style Side Peek Drawer for all Admin detail inspections. */
export function AdminDrawer({
	open,
	title,
	subtitle,
	size = 'md',
	headingId,
	onClose,
	closeHref,
	closeLabel = 'Đóng chi tiết',
	headerActions,
	footer,
	children,
}: {
	open: boolean;
	title: string;
	subtitle?: string;
	size?: 'sm' | 'md' | 'lg';
	headingId?: string;
	onClose?: () => void;
	closeHref?: string;
	closeLabel?: string;
	headerActions?: ReactNode;
	footer?: ReactNode;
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
		<div className={styles.peekLayer} role="presentation">
			<button
				type="button"
				className={styles.peekScrim}
				aria-label={closeLabel}
				onClick={handleBackdrop}
			/>
			<aside
				ref={panelRef}
				role="dialog"
				aria-modal="true"
				aria-labelledby={titleId}
				tabIndex={-1}
				data-size={size}
				className={styles.peekPanel}
			>
				<header className={styles.peekHeader}>
					<div className="min-w-0 flex-1">
						<h2 id={titleId} className={styles.peekTitle}>
							{title}
						</h2>
						{subtitle ? <p className={styles.peekSub}>{subtitle}</p> : null}
					</div>
					<div className="flex shrink-0 items-center gap-1.5">
						{headerActions}
						{closeHref && !onClose ? (
							<Link
								href={closeHref}
								scroll={false}
								aria-label={closeLabel}
								title={closeLabel}
								className={styles.peekClose}
							>
								<Icon name="close" size={16} />
							</Link>
						) : (
							<button
								type="button"
								onClick={onClose}
								aria-label={closeLabel}
								title={closeLabel}
								className={styles.peekClose}
							>
								<Icon name="close" size={16} />
							</button>
						)}
					</div>
				</header>
				<div className={styles.peekBody}>{children}</div>
				{footer ? <footer className={styles.peekFooter}>{footer}</footer> : null}
			</aside>
		</div>
	);
}
