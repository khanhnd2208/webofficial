'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
	useCallback,
	useEffect,
	useId,
	useRef,
	useState,
	type FocusEvent,
	type MouseEvent,
} from 'react';

import { AdminIcon, type AdminIconName } from '@/components/admin/AdminIcon';
import styles from '@/components/admin/AdminStudio.module.css';
import workspaceStyles from '@/components/admin/AdminWorkspace.module.css';
import { Icon, type IconName } from '@/components/ui/Icon';
import {
	getAdminNavGroupsForPath,
	isAdminNavActive,
	resolveAdminRoute,
} from '@/config/adminNavigation';
import { isArchivedAdminPath } from '@/config/moduleRegistry';
import { routes } from '@/config/routes';
import { signOutTo } from '@/lib/auth/signOutTo';

const SIDEBAR_COOKIE = 'admin-sidebar-collapsed';

const ADMIN_NAV_ICONS: Record<string, AdminIconName> = {
	[routes.admin.home]: 'overview',
	[routes.admin.archive]: 'archive',
	[routes.admin.inquiries]: 'inbox',
	[routes.admin.learnAnalytics]: 'analytics',
	[routes.admin.recallAnalytics]: 'recallAnalytics',
	[routes.admin.fmt2026]: 'gift',
	[routes.mySpaceTeaching]: 'teaching',
	[routes.myCoursesManage]: 'courses',
	[routes.mySpaceTeachingRecallAnalytics]: 'recallAnalytics',
};

type TooltipState = { label: string; top: number } | null;

function NavItem({
	href,
	label,
	icon,
	mark,
	collapsed,
	active,
	count,
	leavesAdmin,
	onNavigate,
	onHoverTip,
	testId,
}: {
	href: string;
	label: string;
	icon: IconName;
	mark?: AdminIconName;
	collapsed: boolean;
	active?: boolean;
	count?: number;
	leavesAdmin?: boolean;
	onNavigate?: () => void;
	onHoverTip?: (tip: TooltipState) => void;
	testId?: string;
}) {
	const adminIcon = mark ?? ADMIN_NAV_ICONS[href];
	const counted = count ? count.toLocaleString('vi-VN') : null;
	const tipLabel = counted ? `${label} (${counted} mới)` : label;

	function showTip(event: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) {
		if (!collapsed || !onHoverTip) return;
		const rect = event.currentTarget.getBoundingClientRect();
		onHoverTip({ label: tipLabel, top: rect.top + rect.height / 2 });
	}

	function hideTip() {
		if (collapsed && onHoverTip) onHoverTip(null);
	}

	return (
		<Link
			href={href}
			aria-label={collapsed ? (counted ? `${label}, ${counted} mới` : label) : undefined}
			aria-current={active ? 'page' : undefined}
			title={collapsed ? tipLabel : undefined}
			onClick={onNavigate}
			onMouseEnter={showTip}
			onMouseLeave={hideTip}
			onFocus={showTip}
			onBlur={hideTip}
			data-testid={testId}
			data-collapsed={collapsed}
			className={styles.navItem}
		>
			{adminIcon ? <AdminIcon name={adminIcon} size={17} /> : <Icon name={icon} size={17} />}
			<span className={collapsed ? styles.tooltip : 'min-w-0 flex-1 truncate'}>{label}</span>
			{counted ? (
				<span className={collapsed ? styles.navDot : styles.navCount}>
					<span className={collapsed ? 'sr-only' : undefined}>{counted}</span>
					<span className="sr-only"> mới</span>
				</span>
			) : null}
			{leavesAdmin && !collapsed ? (
				<span className={styles.navExit} title="Mở ngoài trang quản trị">
					<AdminIcon name="external" size={13} />
					<span className="sr-only"> (ngoài trang quản trị)</span>
				</span>
			) : null}
		</Link>
	);
}

function NavBody({
	collapsed,
	counts,
	onNavigate,
	onOpenPalette,
	showSearch = false,
	onHoverTip,
}: {
	collapsed: boolean;
	counts: Partial<Record<string, number>>;
	onNavigate?: () => void;
	onOpenPalette?: () => void;
	showSearch?: boolean;
	onHoverTip?: (tip: TooltipState) => void;
}) {
	const pathname = usePathname();
	const { data: session } = useSession();
	const archived = isArchivedAdminPath(pathname);
	const groups = getAdminNavGroupsForPath(pathname);

	function showTip(label: string) {
		return (event: MouseEvent<HTMLElement> | FocusEvent<HTMLElement>) => {
			if (!collapsed || !onHoverTip) return;
			const rect = event.currentTarget.getBoundingClientRect();
			onHoverTip({ label, top: rect.top + rect.height / 2 });
		};
	}

	const hideTip = () => {
		if (collapsed && onHoverTip) onHoverTip(null);
	};

	return (
		<>
			{showSearch && onOpenPalette ? (
				<div className={workspaceStyles.sidebarSearch}>
					<button
						type="button"
						onClick={() => {
							onNavigate?.();
							onOpenPalette();
						}}
						data-collapsed={collapsed}
						aria-label="Tìm nhanh"
						className={workspaceStyles.sidebarSearchBtn}
					>
						<Icon name="search" size={15} />
						<span className="flex-1 text-left">Tìm nhanh…</span>
					</button>
				</div>
			) : null}

			<nav
				className={styles.nav}
				aria-label={archived ? 'Kho lưu trữ' : 'Quản trị'}
				onScroll={hideTip}
			>
				<NavItem
					href={archived ? routes.admin.archive : routes.admin.home}
					label={archived ? 'Kho lưu trữ' : 'Tổng quan'}
					icon="dashboard"
					collapsed={collapsed}
					active={pathname === (archived ? routes.admin.archive : routes.admin.home)}
					onNavigate={onNavigate}
					onHoverTip={onHoverTip}
				/>
				{groups.map(({ group, items }) => (
					<div key={group} className="mt-4">
						{collapsed ? (
							<div className="mx-2 mb-2 border-t border-border" aria-hidden="true" />
						) : (
							<p className={styles.navGroup}>{group}</p>
						)}
						<div className="grid gap-0.5">
							{items.map((item) => (
								<NavItem
									key={item.href}
									{...item}
									count={counts[item.href]}
									collapsed={collapsed}
									active={!item.leavesAdmin && isAdminNavActive(pathname, item.href, item.exact)}
									onNavigate={onNavigate}
									onHoverTip={onHoverTip}
								/>
							))}
						</div>
					</div>
				))}
			</nav>

			<div className={styles.account}>
				<NavItem
					href={archived ? routes.admin.home : routes.admin.archive}
					label={archived ? 'Về Tổng quan' : 'Kho lưu trữ'}
					icon="arrow_back"
					mark={archived ? 'back' : 'archive'}
					collapsed={collapsed}
					onNavigate={onNavigate}
					onHoverTip={onHoverTip}
					testId={archived ? 'archive-sidebar-back' : 'admin-archive-link'}
				/>
				<NavItem
					href={routes.home}
					label="Xem website"
					icon="open_in_new"
					mark="toc"
					leavesAdmin
					collapsed={collapsed}
					onNavigate={onNavigate}
					onHoverTip={onHoverTip}
				/>
				{session?.user && (
					<div className="mt-1.5 border-t border-border pt-2">
						<div
							className={`flex items-center gap-2.5 px-2 py-1.5 ${collapsed ? 'justify-center' : ''}`}
							title={session.user.name ?? 'Admin'}
						>
							<span className={styles.avatar} aria-hidden="true">
								{(session.user.name ?? 'A')[0].toUpperCase()}
							</span>
							{!collapsed && (
								<div className="min-w-0 flex-1">
									<p className="truncate text-xs font-semibold text-foreground">
										{session.user.name ?? 'Admin'}
									</p>
									<p className={`${styles.meta} truncate`}>
										{session.user.email ?? 'Quản trị viên'}
									</p>
								</div>
							)}
						</div>
						<button
							type="button"
							aria-label="Đăng xuất"
							title="Đăng xuất"
							onClick={() => void signOutTo(routes.home)}
							onMouseEnter={showTip('Đăng xuất')}
							onMouseLeave={hideTip}
							onFocus={showTip('Đăng xuất')}
							onBlur={hideTip}
							className={`${styles.navItem} mt-0.5 w-full`}
							data-collapsed={collapsed}
						>
							<AdminIcon name="logout" size={17} />
							{!collapsed && <span>Đăng xuất</span>}
						</button>
					</div>
				)}
			</div>
		</>
	);
}

/** Responsive admin chrome: drawer below 1024px, collapsible sidebar from 1024px. */
export default function AdminSidebar({
	initialCollapsed = false,
	collapsed: controlledCollapsed,
	onToggleCollapsed,
	onOpenPalette,
	newInquiries = 0,
}: {
	initialCollapsed?: boolean;
	collapsed?: boolean;
	onToggleCollapsed?: () => void;
	onOpenPalette?: () => void;
	/** NEW contact messages, shown as a count on the inbox entry. */
	newInquiries?: number;
}) {
	const counts = { [routes.admin.inquiries]: newInquiries };
	const [internalCollapsed, setInternalCollapsed] = useState(initialCollapsed);
	const collapsed = controlledCollapsed ?? internalCollapsed;
	const [drawerOpen, setDrawerOpen] = useState(false);
	const [tooltip, setTooltip] = useState<TooltipState>(null);
	const drawerId = useId();
	const pathname = usePathname();
	const menuButtonRef = useRef<HTMLButtonElement>(null);
	const drawerRef = useRef<HTMLElement>(null);

	const closeDrawer = useCallback(() => setDrawerOpen(false), []);

	const toggleCollapsed = useCallback(() => {
		setTooltip(null);
		if (onToggleCollapsed) {
			onToggleCollapsed();
			return;
		}
		setInternalCollapsed((prev) => {
			const next = !prev;
			document.cookie = `${SIDEBAR_COOKIE}=${next ? '1' : '0'}; Path=/admin; Max-Age=31536000; SameSite=Lax`;
			return next;
		});
	}, [onToggleCollapsed]);

	const archived = isArchivedAdminPath(pathname);
	const brandHref = archived ? routes.admin.archive : routes.admin.home;
	const brandLabel = archived ? 'Kho lưu trữ' : 'Quản trị';
	const routeMeta = resolveAdminRoute(pathname);
	const showMobileCrumb = pathname !== brandHref && routeMeta.label !== brandLabel;

	useEffect(() => {
		// Close the mobile drawer and clear hover tooltip on route change.
		// eslint-disable-next-line react-hooks/set-state-in-effect -- sync UI chrome on pathname change
		setDrawerOpen(false);
		setTooltip(null);
	}, [pathname]);

	useEffect(() => {
		if (!drawerOpen) return;
		const prev = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		const drawer = drawerRef.current;
		const menuButton = menuButtonRef.current;

		function focusable(root: HTMLElement): HTMLElement[] {
			return [
				...root.querySelectorAll<HTMLElement>(
					'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
				),
			].filter((el) => !el.hasAttribute('disabled') && el.getAttribute('aria-hidden') !== 'true');
		}

		const items = drawer ? focusable(drawer) : [];
		(items[0] ?? drawer)?.focus();

		function onKey(e: KeyboardEvent) {
			if (e.key === 'Escape') {
				e.preventDefault();
				closeDrawer();
				return;
			}
			if (e.key !== 'Tab' || !drawer) return;
			const cycle = focusable(drawer);
			if (cycle.length === 0) {
				e.preventDefault();
				return;
			}
			const first = cycle[0]!;
			const last = cycle[cycle.length - 1]!;
			if (e.shiftKey && document.activeElement === first) {
				e.preventDefault();
				last.focus();
			} else if (!e.shiftKey && document.activeElement === last) {
				e.preventDefault();
				first.focus();
			}
		}

		function onResize() {
			if (window.matchMedia('(min-width: 1024px)').matches) closeDrawer();
		}

		document.addEventListener('keydown', onKey);
		window.addEventListener('resize', onResize);
		return () => {
			document.body.style.overflow = prev;
			document.removeEventListener('keydown', onKey);
			window.removeEventListener('resize', onResize);
			menuButton?.focus();
		};
	}, [drawerOpen, closeDrawer]);

	return (
		<>
			<header className={styles.mobileBar}>
				<button
					ref={menuButtonRef}
					type="button"
					className={`${styles.button} ${styles.quiet} relative shrink-0 !px-2.5`}
					aria-label={drawerOpen ? 'Đóng menu' : 'Mở menu'}
					aria-expanded={drawerOpen}
					aria-controls={drawerId}
					data-testid="admin-menu-button"
					onClick={() => setDrawerOpen((v) => !v)}
				>
					<Icon name="menu" size={19} />
					{newInquiries > 0 && !drawerOpen ? (
						<span className={styles.mobileBadgeDot} aria-hidden="true" />
					) : null}
				</button>
				<div className="flex min-w-0 flex-1 items-center gap-1.5">
					<Link href={brandHref} className="shrink-0 text-sm font-semibold text-foreground">
						{brandLabel}
					</Link>
					{showMobileCrumb ? (
						<>
							<Icon name="chevron_right" size={14} className="shrink-0 text-muted opacity-55" />
							<span className="min-w-0 truncate text-sm font-medium text-foreground-secondary">
								{routeMeta.label}
							</span>
						</>
					) : null}
				</div>
				{onOpenPalette ? (
					<button
						type="button"
						onClick={onOpenPalette}
						className={`${styles.button} ${styles.quiet} shrink-0 !px-2`}
						aria-label="Tìm nhanh"
						title="Tìm nhanh (⌘K)"
					>
						<Icon name="search" size={18} />
					</button>
				) : null}
				<Link
					href={routes.home}
					className={`${styles.button} ${styles.quiet} shrink-0 !px-2`}
					aria-label="Xem website"
					title="Xem website"
				>
					<AdminIcon name="toc" size={18} />
				</Link>
			</header>

			{drawerOpen && (
				<div className={styles.drawerLayer} role="presentation">
					<button
						type="button"
						className={styles.scrim}
						aria-label="Đóng menu"
						onClick={closeDrawer}
					/>
					<aside
						ref={drawerRef}
						id={drawerId}
						role="dialog"
						aria-modal="true"
						aria-label={archived ? 'Menu kho lưu trữ' : 'Menu quản trị'}
						tabIndex={-1}
						data-testid="admin-mobile-drawer"
						className={styles.drawer}
					>
						<div className={styles.brand}>
							<span className={styles.brandLink}>
								<span className={styles.brandMark} data-variant={archived ? 'archive' : 'main'}>
									{archived ? <AdminIcon name="archive" size={14} /> : 'DK'}
								</span>
								<span>{brandLabel}</span>
							</span>
							<button
								type="button"
								onClick={closeDrawer}
								className={`${styles.button} ${styles.quiet} !px-2`}
								aria-label="Đóng"
							>
								<Icon name="close" size={18} />
							</button>
						</div>
						<NavBody
							collapsed={false}
							counts={counts}
							onNavigate={closeDrawer}
							onOpenPalette={onOpenPalette}
							showSearch
						/>
					</aside>
				</div>
			)}

			<aside className={styles.sidebar} data-collapsed={collapsed}>
				<div className={styles.brand}>
					{!collapsed && (
						<Link href={brandHref} className={styles.brandLink}>
							<span className={styles.brandMark} data-variant={archived ? 'archive' : 'main'}>
								{archived ? <AdminIcon name="archive" size={14} /> : 'DK'}
							</span>
							<span className="truncate">{brandLabel}</span>
						</Link>
					)}
					<button
						type="button"
						onClick={toggleCollapsed}
						className={`${styles.button} ${styles.quiet} ${styles.buttonSm} !px-2 ${collapsed ? 'mx-auto' : ''}`}
						aria-label={collapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar'}
						title={collapsed ? 'Mở rộng sidebar ([)' : 'Thu gọn sidebar ([)'}
					>
						<Icon name={collapsed ? 'chevron_right' : 'sidebar'} size={17} />
					</button>
				</div>
				<NavBody
					collapsed={collapsed}
					counts={counts}
					onOpenPalette={onOpenPalette}
					onHoverTip={setTooltip}
				/>
				{collapsed && tooltip ? (
					<span
						role="tooltip"
						className={styles.floatingTooltip}
						style={{ top: `${tooltip.top}px` }}
					>
						{tooltip.label}
					</span>
				) : null}
			</aside>
		</>
	);
}
