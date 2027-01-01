'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useEffect, useId, useRef, useState } from 'react';

import { followInNotebook } from '@/components/site/cover/notebookAddress';
import { Icon, type IconName } from '@/components/ui/Icon';
import {
	ADMIN_MENU_LINKS,
	LECTURER_MENU_LINKS,
	USER_MENU_LINKS,
	afterSignOutPath,
} from '@/config/navigation';
import { routes } from '@/config/routes';
import BookingInbox from '@/features/booking/components/BookingInbox';
import { useBookingStatus } from '@/features/booking/components/useBookingStatus';
import { signOutTo } from '@/lib/auth/signOutTo';
import { inAppBrowserName } from '@/lib/auth/inAppBrowser';
import { rememberReturnPosition } from '@/lib/auth/returnPosition';
import { startGoogleSignIn } from '@/lib/auth/startGoogleSignIn';
import { USER_ROLE_LABEL } from '@/types/user';

const MENU_ICONS: Record<string, IconName> = {
	[routes.mySpaceTeaching]: 'school',
	[routes.admin.home]: 'dashboard',
	[routes.myCourses]: 'book',
	[routes.myBooking]: 'calendar_month',
	[routes.account]: 'person',
};

type SiteAuthChipProps = {
	/**
	 * `bar` sits inside an app header (courses, games, account), `badge` is the narrow form for
	 * game rooms; the others float on public pages.
	 */
	variant?: 'chrome' | 'intro' | 'introMobile' | 'bar' | 'badge';
	className?: string;
	/** False inside a game room: signing in there is never needed, so only show who is signed in. */
	showSignIn?: boolean;
};

const variantClass = {
	chrome: 'text-caption tracking-[0.06em] text-ink-secondary hover:text-ink focus-visible:text-ink',
	intro:
		'font-display text-subhead tracking-[0.08em] text-ink/70 hover:text-ink focus-visible:text-ink',
	introMobile:
		'text-footnote tracking-[0.08em] text-ink-secondary hover:text-ink focus-visible:text-ink',
	bar: 'rounded-lg px-2 text-footnote font-medium whitespace-nowrap text-current opacity-85 hover:bg-paper/70 hover:opacity-100 focus-visible:opacity-100 sm:text-subhead sm:font-normal',
	badge:
		'text-caption whitespace-nowrap text-current opacity-80 hover:opacity-100 focus-visible:opacity-100',
} as const;

/** Vietnamese names end with the given name: "Nguyễn Duy Khánh" → "Khánh". */
function shortName(name: string | null | undefined, email: string | null | undefined): string {
	const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
	if (words.length) return words[words.length - 1]!;
	return (email ?? 'Tài khoản').split('@')[0]!;
}

function currentLocation(pathname: string): string {
	if (typeof window === 'undefined') return pathname || routes.home;
	return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

/**
 * The one sign-in indicator on the site. Signed out it starts Google sign-in and returns here;
 * signed in it names the account, marks admins and lecturers, and opens a menu with the places an account
 * unlocks and "Đăng xuất".
 */
export default function SiteAuthChip({
	variant = 'chrome',
	className = '',
	showSignIn = true,
}: SiteAuthChipProps) {
	const pathname = usePathname() || routes.home;
	const { data: session, status } = useSession();
	const router = useRouter();
	const [signingIn, setSigningIn] = useState(false);
	const [open, setOpen] = useState(false);
	const booking = useBookingStatus(status === 'authenticated');
	const rootRef = useRef<HTMLDivElement>(null);
	const buttonRef = useRef<HTMLButtonElement>(null);
	const panelId = useId();

	useEffect(() => {
		if (!open) return;
		function onPointer(event: PointerEvent) {
			if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
		}
		function onKey(event: KeyboardEvent) {
			if (event.key !== 'Escape') return;
			setOpen(false);
			buttonRef.current?.focus();
		}
		document.addEventListener('pointerdown', onPointer);
		document.addEventListener('keydown', onKey);
		return () => {
			document.removeEventListener('pointerdown', onPointer);
			document.removeEventListener('keydown', onKey);
		};
	}, [open]);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect -- close on pathname change
		setOpen(false);
	}, [pathname]);

	useEffect(() => {
		const reset = (event: PageTransitionEvent) => {
			if (event.persisted) setSigningIn(false);
		};
		window.addEventListener('pageshow', reset);
		return () => window.removeEventListener('pageshow', reset);
	}, []);

	async function handleSignIn() {
		const destination = currentLocation(pathname);
		const loginHref = `${routes.login}?from=${encodeURIComponent(destination)}`;
		try {
			rememberReturnPosition(window.sessionStorage, {
				path: `${window.location.pathname}${window.location.search}`,
				y: Math.round(window.scrollY),
			});
		} catch {
			// Blocked storage still permits sign-in and a return to the page.
		}
		if (inAppBrowserName(navigator.userAgent)) {
			router.push(loginHref);
			return;
		}
		setSigningIn(true);
		try {
			await startGoogleSignIn(destination);
		} catch {
			setSigningIn(false);
			router.push(loginHref);
		}
	}

	const base = `inline-flex min-h-11 items-center whitespace-nowrap transition-colors duration-(--dur-2) ease-(--ease-out) focus-visible:outline-none ${variantClass[variant]} ${className}`;

	if (status === 'loading') {
		if (!showSignIn) return null;
		// Hold the space without flashing "Đăng nhập" at someone who is signed in.
		return <span aria-hidden="true" className={`${base} invisible`} data-auth-state="loading" />;
	}

	if (!session?.user) {
		if (!showSignIn) return null;
		return (
			<button
				type="button"
				disabled={signingIn}
				onClick={() => void handleSignIn()}
				data-testid="site-auth-chip"
				data-auth-state="signed-out"
				className={`${base} disabled:cursor-wait`}
			>
				{signingIn ? 'Đang mở Google…' : 'Đăng nhập'}
			</button>
		);
	}

	const isAdmin = session.user.role === 'admin';
	const isLecturer = session.user.role === 'lecturer';
	const roleLabel = isAdmin || isLecturer ? USER_ROLE_LABEL[session.user.role] : null;
	const workspace = isAdmin
		? { title: 'Không gian quản trị', links: ADMIN_MENU_LINKS }
		: isLecturer
			? { title: 'Giảng dạy', links: LECTURER_MENU_LINKS }
			: null;
	const name = shortName(session.user.name, session.user.email);
	const hideAdminPillOnPhone = variant === 'bar' || variant === 'chrome';

	function renderMenuItem(item: { href: string; label: string }) {
		const itemPath = item.href.split('?')[0];
		const active =
			!item.href.includes('?') &&
			(itemPath === routes.admin.home
				? pathname === routes.admin.home || pathname.startsWith('/admin/')
				: pathname === itemPath || pathname.startsWith(`${itemPath}/`));
		const icon = MENU_ICONS[item.href] ?? 'chevron_right';
		return (
			<li key={item.href}>
				<Link
					href={item.href}
					onClick={(event) => {
						followInNotebook(event);
						// Already at that spread, the address does not change and nothing else closes the menu.
						setOpen(false);
					}}
					aria-current={active ? 'page' : undefined}
					className={`flex min-h-11 items-center gap-2.5 px-3.5 text-sm transition-colors duration-(--dur-1) ease-(--ease-out) hover:bg-paper focus-visible:bg-paper focus-visible:outline-none ${
						active ? 'bg-paper/70 font-semibold text-ink' : 'text-ink'
					}`}
				>
					<Icon name={icon} size={16} className="shrink-0 text-ink-secondary" />
					<span className="min-w-0 flex-1 truncate">{item.label}</span>
				</Link>
			</li>
		);
	}

	return (
		<div
			ref={rootRef}
			className="relative"
			onBlur={(event) => {
				// Tabbing past the last link closes the panel, like any disclosure.
				if (!rootRef.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
			}}
		>
			<button
				ref={buttonRef}
				type="button"
				data-testid="site-auth-chip"
				data-auth-state={isAdmin ? 'admin' : 'signed-in'}
				aria-expanded={open}
				aria-controls={panelId}
				aria-label={`Tài khoản ${session.user.name ?? name}${roleLabel ? ` (${roleLabel.toLowerCase()})` : ''}`}
				onClick={() => setOpen((value) => !value)}
				className={`${base} gap-1.5`}
			>
				<span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full bg-success" />
				{variant === 'badge' && isAdmin ? null : (
					<span
						className={`truncate tracking-normal normal-case ${
							variant === 'badge'
								? 'max-w-[4.5rem]'
								: variant === 'bar' || variant === 'chrome'
									? 'max-w-[5rem] sm:max-w-[9rem]'
									: 'max-w-[9rem]'
						}`}
					>
						{name}
					</span>
				)}
				{isAdmin ? (
					// On a phone the top bar has no room for the pill next to the wordmark; the menu
					// still identifies the account as an admin.
					<span
						className={`rounded-full border border-current/60 px-1.5 py-px text-caption leading-none tracking-[0.06em] uppercase ${hideAdminPillOnPhone ? 'max-sm:hidden' : ''}`}
					>
						Admin
					</span>
				) : null}
				<Icon
					name="expand_more"
					size={15}
					className={`shrink-0 opacity-70 transition-transform duration-(--dur-1) ease-(--ease-out) ${open ? 'rotate-180' : ''}`}
				/>
			</button>

			{open ? (
				<div
					id={panelId}
					aria-label="Tài khoản"
					role="group"
					className="site-menu absolute top-full right-0 z-[60] mt-2 w-64 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-md border border-hairline bg-canvas text-left text-subhead tracking-normal text-ink normal-case shadow-lg"
				>
					<div className="border-b border-hairline px-3.5 py-3">
						<div className="flex items-center gap-2">
							<p className="min-w-0 truncate text-sm font-semibold text-ink">
								{session.user.name ?? name}
							</p>
							{roleLabel ? (
								<span className="shrink-0 rounded-full border border-hairline bg-paper px-2 py-0.5 text-caption leading-none font-medium text-ink-secondary">
									{roleLabel}
								</span>
							) : null}
						</div>
						<p className="mt-0.5 truncate text-caption text-ink-secondary">{session.user.email}</p>
					</div>
					{workspace ? (
						<div className="py-1.5">
							<p className="px-3.5 pb-1 pt-0.5 text-caption font-semibold text-ink-secondary">
								{workspace.title}
							</p>
							<ul>{workspace.links.map(renderMenuItem)}</ul>
						</div>
					) : null}
					<div className={workspace ? 'border-t border-hairline py-1.5' : 'py-1.5'}>
						{workspace ? (
							<p className="px-3.5 pb-1 pt-0.5 text-caption font-semibold text-ink-secondary">
								Cá nhân
							</p>
						) : null}
						{booking.started ? (
							<div className="px-3.5">
								<BookingInbox key={session.user.id} />
							</div>
						) : null}
						<ul>
							{USER_MENU_LINKS.filter(
								({ href }) => href !== routes.myBooking || booking.started,
							).map(renderMenuItem)}
						</ul>
					</div>
					<div className="border-t border-hairline py-1">
						<button
							type="button"
							data-testid="site-sign-out"
							onClick={() => void signOutTo(afterSignOutPath(currentLocation(pathname)))}
							className="flex min-h-11 w-full items-center gap-2.5 px-3.5 text-left text-sm text-ink-secondary transition-colors duration-(--dur-1) ease-(--ease-out) hover:bg-paper hover:text-ink focus-visible:bg-paper focus-visible:outline-none"
						>
							<Icon name="logout" size={16} className="shrink-0" />
							<span>Đăng xuất</span>
						</button>
					</div>
				</div>
			) : null}
		</div>
	);
}
