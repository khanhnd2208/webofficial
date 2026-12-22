/**
 * Operating-mode registry — classifies product modules as active or archived.
 *
 * Admin navigation and the archive shell read from this file. A module that is
 * no longer used at all is deleted, not listed here (docs/archive/src-archived.md).
 */

import type { McIconName } from '@/components/workspace/ui/McIcon';

import { routes } from './routes';

export type ModuleStatus = 'active' | 'archived';

export type OperatingModule = {
	id: string;
	status: ModuleStatus;
	label: string;
	description: string;
	icon: McIconName;
	/** Group heading in the archive hub / archive sidebar. */
	archiveGroup: string;
	adminHref: string;
	adminPrefixes: readonly string[];
	/** Sidebar group for active modules; modules without one stay out of the main menu. */
	navGroup?: AdminNavGroupName;
	/** Sidebar entry when it differs from the module label or admin URL. */
	nav?: { label?: string; href?: string; leavesAdmin?: boolean };
};

/** Main sidebar groups, in display order. */
export const ADMIN_NAV_GROUP_NAMES = ['Website', 'Giảng dạy'] as const;
export type AdminNavGroupName = (typeof ADMIN_NAV_GROUP_NAMES)[number];

export const OPERATING_MODULES: readonly OperatingModule[] = [
	{
		id: 'inquiries',
		status: 'active',
		label: 'Hộp thư liên hệ',
		description: 'Lời nhắn từ biểu mẫu liên hệ',
		icon: 'forum',
		archiveGroup: 'Website',
		adminHref: routes.admin.inquiries,
		adminPrefixes: [routes.admin.inquiries],
		navGroup: 'Website',
	},
	{
		id: 'users',
		status: 'active',
		label: 'Người dùng',
		description: 'Tài khoản đã đăng ký và quyền quản trị',
		icon: 'groups',
		archiveGroup: 'Users',
		adminHref: routes.admin.users,
		adminPrefixes: [routes.admin.users],
		navGroup: 'Website',
	},
	{
		id: 'teaching',
		status: 'active',
		label: 'Teaching',
		description: 'Lớp học, điểm danh và Active Recall theo môn',
		icon: 'event_available',
		archiveGroup: 'Teaching',
		adminHref: routes.admin.teaching,
		adminPrefixes: [routes.admin.teaching, routes.admin.activeRecall],
		navGroup: 'Giảng dạy',
		// Teaching keeps its own workspace; the menu leads there and says so.
		nav: { label: 'Lớp & môn học', href: routes.mySpaceTeaching, leavesAdmin: true },
	},
	{
		id: 'learn-courses',
		status: 'active',
		label: 'Khóa học tự học',
		description: 'Soạn, xuất bản và sắp xếp khóa học tự học',
		icon: 'library_books',
		archiveGroup: 'My Space',
		adminHref: routes.myCoursesManage,
		adminPrefixes: [],
		navGroup: 'Giảng dạy',
		// Courses are managed in their own workspace; the menu leads there and says so.
		nav: { leavesAdmin: true },
	},
	{
		id: 'fmt2026',
		status: 'archived',
		label: 'Quầy quà FMT 2026',
		description: 'Kho quà và lịch sử bốc quà ở booth FMT 2026',
		icon: 'workspace_premium',
		archiveGroup: 'FMT 2026',
		adminHref: routes.admin.fmt2026,
		adminPrefixes: [routes.admin.fmt2026],
		// The event is over (FMT2026_IS_CLOSED); its public page stays up with a closing note.
	},
	{
		id: 'unreleased-quiz',
		status: 'archived',
		label: 'Quiz UNRELEASED',
		description: 'Kết quả ẩn danh của quiz trước workshop UNRELEASED',
		icon: 'bar_chart',
		archiveGroup: 'UNRELEASED',
		adminHref: routes.admin.unreleasedQuiz,
		adminPrefixes: [routes.admin.unreleasedQuiz],
		// The event is over (UNRELEASED_IS_CLOSED); its public page stays up with a closing note.
	},
	{
		id: 'unreleased-gift',
		status: 'archived',
		label: 'Đánh giá UNRELEASED',
		description: 'Điểm và nhận xét ẩn danh sau workshop UNRELEASED',
		icon: 'bar_chart',
		archiveGroup: 'UNRELEASED',
		adminHref: routes.admin.unreleasedGift,
		adminPrefixes: [routes.admin.unreleasedGift],
		// The event is over (UNRELEASED_IS_CLOSED); its public page stays up with a closing note.
	},
	{
		id: 'learning-analytics',
		status: 'active',
		label: 'Thống kê khóa học',
		description: 'Lượt vào khóa học, tiến độ và thời gian tương tác',
		icon: 'bar_chart',
		archiveGroup: 'My Space',
		adminHref: routes.admin.learnAnalytics,
		adminPrefixes: [routes.admin.learnAnalytics],
		navGroup: 'Giảng dạy',
	},
	{
		id: 'recall-analytics',
		status: 'active',
		label: 'Thống kê Recall',
		description: 'Lượt ôn tập Active Recall theo lớp, bộ thẻ và Kiểm tra bài cũ',
		icon: 'bar_chart',
		archiveGroup: 'Teaching',
		adminHref: routes.admin.recallAnalytics,
		adminPrefixes: [routes.admin.recallAnalytics],
		navGroup: 'Giảng dạy',
	},
	{
		id: 'media',
		status: 'archived',
		label: 'Tệp media',
		description: 'Tệp tải lên',
		icon: 'upload',
		archiveGroup: 'Media',
		adminHref: routes.admin.media,
		adminPrefixes: [routes.admin.media],
	},
	{
		id: 'settings',
		status: 'archived',
		label: 'Cài đặt',
		description: 'Cấu hình hệ thống',
		icon: 'settings',
		archiveGroup: 'Settings',
		adminHref: routes.admin.settings,
		adminPrefixes: [routes.admin.settings],
	},
] as const;

export type OperatingModuleId = (typeof OPERATING_MODULES)[number]['id'];

export function matchesPathPrefix(pathname: string, candidate: string): boolean {
	return pathname === candidate || pathname.startsWith(`${candidate}/`);
}

const ADMIN_PREFIXES = OPERATING_MODULES.flatMap((area) =>
	area.adminPrefixes.map((prefix) => ({ area, prefix })),
).sort((a, b) => b.prefix.length - a.prefix.length);

export function resolveModuleByAdminPath(pathname: string): OperatingModule | null {
	for (const entry of ADMIN_PREFIXES) {
		if (matchesPathPrefix(pathname, entry.prefix)) return entry.area;
	}
	return null;
}

export function getActiveModules(): OperatingModule[] {
	return OPERATING_MODULES.filter((area) => area.status === 'active');
}

export function getArchivedModules(): OperatingModule[] {
	return OPERATING_MODULES.filter((area) => area.status === 'archived');
}

export function getArchivedModulesByGroup(): Array<{
	group: string;
	modules: OperatingModule[];
}> {
	const groups: Array<{ group: string; modules: OperatingModule[] }> = [];
	for (const area of getArchivedModules()) {
		const existing = groups.find((entry) => entry.group === area.archiveGroup);
		if (existing) {
			existing.modules.push(area);
			continue;
		}
		groups.push({ group: area.archiveGroup, modules: [area] });
	}
	return groups;
}

const MAIN_ADMIN_EXACT = new Set<string>([routes.admin.home]);

export function isMainAdminPath(pathname: string): boolean {
	if (MAIN_ADMIN_EXACT.has(pathname)) return true;
	const area = resolveModuleByAdminPath(pathname);
	return area?.status === 'active';
}

export function isArchivedAdminPath(pathname: string): boolean {
	if (!pathname.startsWith('/admin')) return false;
	if (pathname === routes.admin.archive || matchesPathPrefix(pathname, routes.admin.archive)) {
		return true;
	}
	if (isMainAdminPath(pathname)) return false;
	return true;
}

export function getActiveAdminNavGroups(): Array<{
	group: AdminNavGroupName;
	items: Array<{ href: string; label: string; icon: McIconName; leavesAdmin?: boolean }>;
}> {
	const active = getActiveModules();
	return ADMIN_NAV_GROUP_NAMES.map((group) => ({
		group,
		items: active
			.filter((area) => area.navGroup === group)
			.map((area) => ({
				href: area.nav?.href ?? area.adminHref,
				label: area.nav?.label ?? area.label,
				icon: area.icon,
				...(area.nav?.leavesAdmin ? { leavesAdmin: true } : {}),
			})),
	})).filter((entry) => entry.items.length > 0);
}
