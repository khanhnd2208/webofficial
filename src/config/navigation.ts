/**
 * Navigation configuration for the public chrome: the site header (wordmark, trail, contact
 * button, account menu) and the rules for which paths show it or require sign-in.
 *
 * The public IA is the cover (`/`) with two doors, Về tôi and Học tập (`PRIMARY_NAV_LINKS`),
 * which the cover and the header both show.
 */

import { routes } from './routes';

export interface NavLink {
	href: string;
	label: string;
}

export interface PrimaryNavItem extends NavLink {
	id: 'about' | 'learning';
}

/** Persistent top-level destinations on the public SiteHeader (one tap from any page). */
export const PRIMARY_NAV_LINKS: readonly PrimaryNavItem[] = [
	{ id: 'about', href: routes.contact, label: 'Về tôi' },
	{ id: 'learning', href: routes.learnCourses, label: 'Học tập' },
];

/** Active primary section for the given pathname, or null on the cover and utility pages. */
export function getActivePrimaryNav(pathname: string): PrimaryNavItem['id'] | null {
	const path = barePath(pathname);
	if (path === routes.contact) return 'about';
	if (
		path === routes.learnCourses ||
		path.startsWith(`${routes.learnCourses}/`) ||
		path === routes.classes ||
		path.startsWith(`${routes.classes}/`)
	) {
		return 'learning';
	}
	return null;
}

/** The header's contact button; opens the quick message sheet on desktop (hidden on /ve-toi). */
export const CONTACT_CTA: NavLink = {
	href: routes.contact,
	label: 'Gửi lời nhắn',
};

/** Prefixes that keep the page's own chrome and skip the route entrance animation. */
const INTERNAL_CHROME_PREFIXES = [
	'/admin',
	'/tai-khoan',
	'/dang-nhap',
	'/my-space/teaching',
	'/my-space/courses',
	'/khoa-hoc',
] as const;

export function isInternalChromePath(pathname: string): boolean {
	if (pathname === routes.learnCourses) return false;
	return INTERNAL_CHROME_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

/**
 * Pages that send a signed-out visitor to the login page: every `redirect(...login...)` in
 * src/app. Keep in step when a page starts requiring an account.
 */
const SIGN_IN_REQUIRED_PREFIXES = [
	'/admin',
	'/tai-khoan',
	'/my-space/teaching',
	'/my-space/courses',
	'/khoa-hoc',
	'/dat-lich/cua-toi',
] as const;

function matchesPrefix(pathname: string, prefix: string): boolean {
	return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** A course's overview, which anyone may read, inside a course address such as one of its lessons. */
function courseOverviewPath(pathname: string): string | null {
	return /^\/(?:khoa-hoc|my-space\/courses)\/[^/]+/.exec(pathname)?.[0] ?? null;
}

/**
 * The nearest page a signed-out visitor can read: the same one when it is public, a course's
 * overview for one of its lessons, the booking page for someone's own bookings, otherwise the cover. Used by "Đăng xuất" and by "Quay lại" on
 * the login page, so nobody is bounced straight into the login page they just left.
 */
export function afterSignOutPath(location: string): string {
	if (!isSignInRequiredPath(location)) return location;
	const path = location.split(/[?#]/)[0];
	if (matchesPrefix(path, routes.myBooking)) return routes.booking;
	return courseOverviewPath(path) ?? routes.home;
}

/** True when a signed-out visitor opening this path would be sent to the login page. */
export function isSignInRequiredPath(location: string): boolean {
	const [beforeHash] = location.split('#');
	const [path, query = ''] = beforeHash.split('?');
	const pathname = path || routes.home;
	if (pathname === routes.learnCourses) return false;
	// A course opens on its public overview; only its lessons (`?s=`) and Studio need an account.
	if (courseOverviewPath(pathname) === pathname) return new URLSearchParams(query).has('s');
	return SIGN_IN_REQUIRED_PREFIXES.some((prefix) => matchesPrefix(pathname, prefix));
}

/** Public teaching class pages, including the Lớp học tab itself. */
function isLopPath(pathname: string): boolean {
	return pathname === '/lop' || pathname.startsWith('/lop/');
}

/** Authenticated user menu */
export const USER_MENU_LINKS: NavLink[] = [
	{ href: routes.myCourses, label: 'Khóa học của tôi' },
	/** Shown once booking has been turned on. */
	{ href: routes.myBooking, label: 'Lịch hẹn của tôi' },
	{ href: routes.account, label: 'Tài khoản' },
];

/** Workspace of a lecturer: the classes an admin assigned to them. */
export const LECTURER_MENU_LINKS: NavLink[] = [
	{ href: routes.mySpaceTeaching, label: 'Lớp của tôi' },
];

/** Workspaces only an admin can open; listed above USER_MENU_LINKS in the account menu. */
export const ADMIN_MENU_LINKS: NavLink[] = [
	{ href: routes.mySpaceTeaching, label: 'Lớp & môn học' },
	{ href: routes.admin.home, label: 'Quản trị' },
];

export type SiteCrumb = { label: string; href?: string };

function barePath(pathname: string): string {
	return pathname.split(/[?#]/)[0] || routes.home;
}

/**
 * Breadcrumb after the "Duy Khánh" wordmark. Detail pages name their parent only,
 * because the header does not know the page title.
 */
export function getSiteTrail(pathname: string): SiteCrumb[] {
	const path = barePath(pathname);
	if (path === routes.home) return [];
	if (path === routes.learnCourses || path === routes.classes) {
		return [{ label: 'Học tập' }];
	}
	if (path === routes.contact) return [{ label: 'Về tôi' }];
	if (path === routes.booking) return [{ label: 'Đặt lịch' }];
	if (path.startsWith(`${routes.booking}/`)) return [{ label: 'Đặt lịch', href: routes.booking }];
	if (path === routes.login) return [{ label: 'Đăng nhập' }];
	if (path === routes.account) return [{ label: 'Tài khoản' }];
	if (path.startsWith(`${routes.account}/`)) {
		return [{ label: 'Tài khoản', href: routes.account }];
	}
	if (path === '/chinh-sach' || path.startsWith('/chinh-sach/')) {
		return [{ label: 'Chính sách' }];
	}
	if (path === routes.activeRecall || path.startsWith(`${routes.activeRecall}/`)) {
		return [{ label: 'Ôn tập' }];
	}
	return [];
}

/**
 * Sticky public header. On the cover it floats over the artwork.
 * Absent on teaching, admin, course readers and the UNRELEASED event pages.
 */
export function isSiteHeaderPath(pathname: string): boolean {
	const path = barePath(pathname);
	// A class page wears its own chrome; the Lớp học tab itself (/lop) is part of Học tập.
	if (path !== routes.classes && isLopPath(path)) return false;
	if (matchesPrefix(path, routes.publicCourseRecallRoot)) return false;
	// A deck is a one-screen study tool with its own back button; the index keeps the header.
	if (path.startsWith(`${routes.activeRecall}/`)) return false;
	if (path.startsWith('/admin')) return false;
	if (path.startsWith('/my-space/teaching')) return false;
	if (path.startsWith('/my-space/courses')) return false;
	// The catalog alias rewrites to the public discovery page; only readers hide this header.
	if (path.startsWith(`${routes.learnCourses}/`)) return false;
	if (path.startsWith('/progress')) return false;
	// UNRELEASED pages wear the workshop's own brand and top bar.
	if (path === routes.unreleased || path.startsWith(routes.unreleasedGift)) return false;
	// The FMT 2026 booth runs full-screen on the event laptop.
	if (matchesPrefix(path, routes.fmt2026)) return false;
	return true;
}
