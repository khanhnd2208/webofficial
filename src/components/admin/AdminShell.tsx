'use client';

import type { ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import AdminSidebar from '@/app/admin/AdminSidebar';
import { AdminCommandPalette } from '@/components/admin/AdminCommandPalette';
import { AdminLocalNav } from '@/components/admin/AdminLocalNav';
import { AdminTopBar } from '@/components/admin/AdminTopBar';
import { ArchiveBanner } from '@/components/admin/ArchiveBanner';
import { resolveAdminRoute } from '@/config/adminNavigation';
import { isArchivedAdminPath } from '@/config/moduleRegistry';

import styles from './AdminStudio.module.css';

const SIDEBAR_COOKIE = 'admin-sidebar-collapsed';

function isEditableTarget(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	const tag = target.tagName;
	return (
		tag === 'INPUT' ||
		tag === 'TEXTAREA' ||
		tag === 'SELECT' ||
		target.isContentEditable ||
		Boolean(target.closest('[contenteditable="true"]'))
	);
}

export default function AdminShell({
	children,
	sidebarCollapsed = false,
	newInquiries = 0,
}: {
	children: ReactNode;
	sidebarCollapsed?: boolean;
	newInquiries?: number;
}) {
	const pathname = usePathname();
	const meta = resolveAdminRoute(pathname);
	const archived = isArchivedAdminPath(pathname);

	const [collapsed, setCollapsed] = useState(sidebarCollapsed);
	const [paletteOpen, setPaletteOpen] = useState(false);

	const toggleCollapsed = useCallback(() => {
		setCollapsed((prev) => {
			const next = !prev;
			document.cookie = `${SIDEBAR_COOKIE}=${next ? '1' : '0'}; Path=/admin; Max-Age=31536000; SameSite=Lax`;
			return next;
		});
	}, []);

	const openPalette = useCallback(() => setPaletteOpen(true), []);
	const closePalette = useCallback(() => setPaletteOpen(false), []);

	useEffect(() => {
		function onKeyDown(event: KeyboardEvent) {
			const key = event.key.toLowerCase();
			if ((event.metaKey || event.ctrlKey) && key === 'k') {
				event.preventDefault();
				setPaletteOpen((prev) => !prev);
				return;
			}
			if ((event.metaKey || event.ctrlKey) && key === 'b' && !isEditableTarget(event.target)) {
				event.preventDefault();
				toggleCollapsed();
				return;
			}
			if (
				!event.metaKey &&
				!event.ctrlKey &&
				!event.altKey &&
				event.key === '[' &&
				!paletteOpen &&
				!isEditableTarget(event.target)
			) {
				event.preventDefault();
				toggleCollapsed();
			}
		}
		document.addEventListener('keydown', onKeyDown);
		return () => document.removeEventListener('keydown', onKeyDown);
	}, [paletteOpen, toggleCollapsed]);

	return (
		<div
			className={`${styles.theme} ${styles.shell}`}
			data-testid="admin-shell"
			data-variant={archived ? 'archive' : 'main'}
		>
			<AdminSidebar
				initialCollapsed={sidebarCollapsed}
				collapsed={collapsed}
				onToggleCollapsed={toggleCollapsed}
				onOpenPalette={openPalette}
				newInquiries={newInquiries}
			/>
			<div className="admin-content min-w-0 flex-1 overflow-auto" data-width={meta.width}>
				<AdminTopBar newInquiries={newInquiries} onOpenPalette={openPalette} />
				{archived ? <ArchiveBanner /> : null}
				{meta.localNav?.length ? (
					<AdminLocalNav items={meta.localNav} action={meta.localNavAction} />
				) : null}
				<main className="min-w-0">{children}</main>
			</div>
			{paletteOpen ? (
				<AdminCommandPalette
					open={paletteOpen}
					onClose={closePalette}
					onToggleSidebar={toggleCollapsed}
					sidebarCollapsed={collapsed}
					newInquiries={newInquiries}
				/>
			) : null}
		</div>
	);
}
