'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';

import QuickContactPanel from '@/components/contact/QuickContactPanel';
import { followInNotebook } from '@/components/site/cover/notebookAddress';
import SiteAuthChip from '@/components/site/SiteAuthChip';
import { Icon } from '@/components/ui/Icon';
import {
	CONTACT_CTA,
	PRIMARY_NAV_LINKS,
	getActivePrimaryNav,
	getSiteTrail,
	isSiteHeaderPath,
	type SiteCrumb,
} from '@/config/navigation';
import { routes } from '@/config/routes';
import { SITE_NAME } from '@/config/site';

function Crumb({ crumb, current }: { crumb: SiteCrumb; current: boolean }) {
	if (crumb.href && !current) {
		return (
			<Link
				href={crumb.href}
				title={crumb.label}
				className="inline-flex min-h-11 max-w-[9rem] shrink-0 items-center truncate rounded-md px-1 text-footnote text-ink-secondary transition-colors duration-(--dur-1) ease-(--ease-out) hover:text-ink md:max-w-[12rem]"
			>
				{crumb.label}
			</Link>
		);
	}
	return (
		<span
			aria-current={current ? 'page' : undefined}
			title={crumb.label}
			className="inline-flex min-h-11 max-w-[11rem] min-w-0 items-center truncate text-footnote font-medium text-ink md:max-w-[18rem] lg:max-w-[26rem]"
		>
			{crumb.label}
		</span>
	);
}

/**
 * One sticky bar for public pages: wordmark, trail, one contact action, account.
 * Transparent at the top of the page; glass once the sentinel has scrolled away.
 * Over the notebook it floats (`personal-book.css`), and its links turn the pages.
 *
 * The root layout renders it wherever isSiteHeaderPath allows. A page whose header depends on
 * more than the path (a course overview, but not its reader) renders its own with `trail`.
 */
export default function SiteHeader({ trail: pageTrail }: { trail?: SiteCrumb[] } = {}) {
	const pathname = usePathname() || routes.home;
	const [panelOpen, setPanelOpen] = useState(false);
	const [scrolled, setScrolled] = useState(false);
	const show = Boolean(pageTrail) || isSiteHeaderPath(pathname);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect -- close the panel when the page changes
		setPanelOpen(false);
	}, [pathname]);

	useEffect(() => {
		const sentinel = document.querySelector('[data-site-header-sentinel]');
		if (!sentinel) return;
		const observer = new IntersectionObserver(([entry]) => setScrolled(!entry.isIntersecting), {
			threshold: 1,
		});
		observer.observe(sentinel);
		return () => observer.disconnect();
	}, [pathname, show]);

	if (!show) return null;

	const onHome = pathname === routes.home;
	const showContact = pathname !== routes.contact;
	const activePrimary = getActivePrimaryNav(pathname);
	const hasDetailTrail = Boolean(pageTrail && pageTrail.length > 0);
	const fullTrail = pageTrail ?? getSiteTrail(pathname);
	// The nav already underlines the section, so the trail starts after it.
	const activeHref = PRIMARY_NAV_LINKS.find((item) => item.id === activePrimary)?.href;
	const trail = activeHref && fullTrail[0]?.href === activeHref ? fullTrail.slice(1) : fullTrail;
	const showTrail = trail.length > 0 && (hasDetailTrail || !activePrimary);

	return (
		<>
			<div data-site-header-sentinel="" aria-hidden="true" className="h-2 w-full" />
			<header
				data-testid="site-header"
				data-scrolled={scrolled ? 'true' : 'false'}
				className={`sticky top-0 -mt-2 z-50 border-b pt-[env(safe-area-inset-top)] transition-[background-color,border-color,backdrop-filter] duration-(--dur-2) ease-(--ease-out) motion-reduce:transition-none ${
					scrolled
						? 'border-hairline bg-canvas/72 backdrop-blur-xl backdrop-saturate-150'
						: 'border-transparent bg-transparent'
				}`}
			>
				<div className="shell flex h-(--site-header-height) items-center justify-between gap-1.5 max-[379px]:px-3 sm:gap-3">
					<div className="flex min-w-0 items-center gap-1.5 sm:gap-4">
						<Link
							href={routes.home}
							onClick={followInNotebook}
							data-testid="site-header-home"
							aria-current={onHome ? 'page' : undefined}
							className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap font-serif text-subhead leading-tight tracking-[-0.015em] text-ink transition-opacity duration-(--dur-1) ease-(--ease-out) hover:opacity-80 min-[360px]:text-body min-[420px]:text-title-3"
						>
							{SITE_NAME}
						</Link>
						<nav
							aria-label="Điều hướng chính"
							className="flex shrink-0 items-center gap-0.5 sm:gap-1"
						>
							{PRIMARY_NAV_LINKS.map((item) => {
								const isActive = activePrimary === item.id;
								const isCurrent = isActive && !hasDetailTrail;
								return (
									<Link
										key={item.id}
										href={item.href}
										onClick={followInNotebook}
										data-testid={`site-header-nav-${item.id}`}
										aria-current={isCurrent ? 'page' : undefined}
										className={`inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-lg px-1.5 text-footnote font-medium transition-colors duration-(--dur-1) ease-(--ease-out) min-[380px]:px-2 sm:px-2.5 sm:text-subhead ${
											isActive
												? 'text-ink underline decoration-accent decoration-2 underline-offset-[6px]'
												: 'text-ink-secondary hover:bg-paper/70 hover:text-ink'
										}`}
									>
										{item.label}
									</Link>
								);
							})}
						</nav>
						{showTrail ? (
							<nav
								aria-label="Đường dẫn"
								className={`min-w-0 items-center gap-1 ${hasDetailTrail ? 'hidden lg:flex' : 'hidden sm:flex'}`}
							>
								<ol className="flex min-w-0 items-center gap-1">
									{trail.map((crumb, index) => {
										const last = index === trail.length - 1;
										return (
											<li
												key={`${crumb.label}-${index}`}
												className={`flex items-center gap-1 ${last ? 'min-w-0' : 'shrink-0'}`}
											>
												<Icon
													name="chevron_right"
													size={14}
													className="shrink-0 text-ink-secondary/45"
												/>
												<Crumb crumb={crumb} current={last && !crumb.href} />
											</li>
										);
									})}
								</ol>
							</nav>
						) : null}
					</div>
					<div className="flex shrink-0 items-center gap-1 sm:gap-2">
						{showContact ? (
							<button
								type="button"
								data-testid="site-header-contact"
								className="hidden min-h-11 items-center gap-1.5 rounded-lg px-2.5 text-subhead font-normal text-ink-secondary transition-colors duration-(--dur-1) ease-(--ease-out) hover:bg-paper/70 hover:text-ink sm:inline-flex"
								onClick={() => setPanelOpen(true)}
							>
								<Icon name="mail" size={15} className="shrink-0 opacity-75" />
								<span>{CONTACT_CTA.label}</span>
							</button>
						) : null}
						{showContact ? (
							<span
								aria-hidden="true"
								data-testid="site-header-divider"
								className="hidden h-4 w-px bg-hairline sm:not-last:block"
							/>
						) : null}
						<SiteAuthChip variant="bar" showSignIn={pathname !== routes.login} />
					</div>
				</div>
			</header>
			{showContact ? (
				<QuickContactPanel
					open={panelOpen}
					onClose={() => setPanelOpen(false)}
					contactContext={{ sourcePage: pathname }}
				/>
			) : null}
		</>
	);
}
