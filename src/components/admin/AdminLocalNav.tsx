'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';

import { Icon } from '@/components/ui/Icon';
import { isAdminNavActive, type AdminNavItem } from '@/config/adminNavigation';

import styles from './AdminWorkspace.module.css';

export function AdminLocalNav({
	items,
	action,
}: {
	items: AdminNavItem[];
	action?: { href: string; label: string; external?: boolean };
}) {
	const pathname = usePathname();
	const scrollerRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const scroller = scrollerRef.current;
		const active = scroller?.querySelector<HTMLElement>("[aria-current='page']");
		if (!scroller || !active || typeof scroller.scrollTo !== 'function') return;
		scroller.scrollTo({
			left: Math.max(0, active.offsetLeft - (scroller.clientWidth - active.clientWidth) / 2),
			behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
		});
	}, [pathname]);

	return (
		<div className={styles.localNavWrap}>
			<div ref={scrollerRef} className={styles.localNavInner}>
				<nav aria-label="Điều hướng mục" className="flex min-w-0 flex-1 items-center gap-1">
					{items.map((item) => {
						const active = isAdminNavActive(pathname, item.href, item.exact);
						return (
							<Link
								key={item.href}
								href={item.href}
								aria-current={active ? 'page' : undefined}
								className={styles.tabItem}
							>
								<Icon name={item.icon} size={15} />
								{item.label}
							</Link>
						);
					})}
				</nav>
				{action ? (
					<Link
						href={action.href}
						target={action.external ? '_blank' : undefined}
						rel={action.external ? 'noreferrer' : undefined}
						className={styles.tabItem}
					>
						{action.label}
						{action.external ? <Icon name="open_in_new" size={14} /> : null}
					</Link>
				) : null}
			</div>
		</div>
	);
}
