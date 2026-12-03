'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { Icon } from '@/components/ui/Icon';
import { resolveAdminRoute } from '@/config/adminNavigation';
import { isArchivedAdminPath } from '@/config/moduleRegistry';
import { routes } from '@/config/routes';

import studioStyles from './AdminStudio.module.css';
import styles from './AdminWorkspace.module.css';

export function AdminTopBar({
	newInquiries = 0,
	onOpenPalette,
}: {
	newInquiries?: number;
	onOpenPalette: () => void;
}) {
	const pathname = usePathname();
	const meta = resolveAdminRoute(pathname);
	const archived = isArchivedAdminPath(pathname);
	const onHome = pathname === routes.admin.home;
	const onArchiveHub = pathname === routes.admin.archive;
	const onInbox =
		pathname === routes.admin.inquiries || pathname.startsWith(`${routes.admin.inquiries}/`);

	return (
		<header className={studioStyles.topbar} data-testid="admin-topbar">
			<nav aria-label="Vị trí hiện tại" className={styles.topbarCrumb}>
				<Link href={routes.admin.home} className={styles.topbarCrumbLink}>
					Quản trị
				</Link>
				{archived ? (
					<>
						<Icon name="chevron_right" size={14} className="shrink-0 opacity-50" />
						{onArchiveHub ? (
							<span className={styles.topbarCrumbCurrent} aria-current="page">
								Kho lưu trữ
							</span>
						) : (
							<>
								<Link href={routes.admin.archive} className={styles.topbarCrumbLink}>
									Kho lưu trữ
								</Link>
								<Icon name="chevron_right" size={14} className="shrink-0 opacity-50" />
								<span className={styles.topbarCrumbCurrent} aria-current="page">
									{meta.label}
								</span>
							</>
						)}
					</>
				) : (
					<>
						<Icon name="chevron_right" size={14} className="shrink-0 opacity-50" />
						<span className={styles.topbarCrumbCurrent} aria-current="page">
							{onHome ? 'Tổng quan' : meta.label}
						</span>
					</>
				)}
			</nav>

			<div className={styles.topbarActions}>
				{newInquiries > 0 && !onInbox ? (
					<Link href={`${routes.admin.inquiries}?status=NEW`} className={styles.inboxPill}>
						<span className={styles.inboxPillDot} aria-hidden="true" />
						{newInquiries.toLocaleString('vi-VN')} liên hệ mới
					</Link>
				) : null}
				<button
					type="button"
					onClick={onOpenPalette}
					className={styles.cmdTrigger}
					aria-label="Tìm nhanh trong quản trị"
					data-testid="admin-cmd-trigger"
				>
					<Icon name="search" size={14} />
					<span className={styles.cmdTriggerText}>Tìm nhanh…</span>
					<kbd className={styles.kbd}>⌘K</kbd>
				</button>
			</div>
		</header>
	);
}
