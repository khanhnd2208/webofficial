/**
 * Operating-mode registry — classifies product modules as active or archived.
 *
 * Navigation, admin shells, sitemap, and public-surface locks all read from
 * this file. Restoring a module later is a status change here plus tests,
 * not a source move.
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
	publicPrefixes: readonly string[];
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
		publicPrefixes: [],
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
		publicPrefixes: [],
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
		publicPrefixes: ['/lop', routes.activeRecall, routes.publicCourseRecallRoot],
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
		publicPrefixes: [],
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
		publicPrefixes: [],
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
		publicPrefixes: [],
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
		publicPrefixes: [],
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
		publicPrefixes: ['/my-space/courses', '/khoa-hoc'],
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
		publicPrefixes: [],
		navGroup: 'Giảng dạy',
	},
	{
		id: 'posts',
		status: 'archived',
		label: 'Bài viết / Ghi chép',
		description: 'Soạn và xuất bản bài viết, ghi chép công khai',
		icon: 'assignment',
		archiveGroup: 'Bài viết / Ghi chép',
		adminHref: routes.admin.posts,
		adminPrefixes: [routes.admin.posts, routes.admin.postCreate],
		publicPrefixes: [routes.notes, routes.posts],
	},
	{
		id: 'my-class',
		status: 'archived',
		label: 'My Class',
		description: 'Studio nội dung, kiểm tra và từ vựng theo khóa',
		icon: 'school',
		archiveGroup: 'My Class',
		adminHref: routes.admin.myClass,
		adminPrefixes: [routes.admin.myClass],
		publicPrefixes: [routes.myClass, '/api/my-class'],
	},
	{
		id: 'myspace-tests',
		status: 'archived',
		label: 'Bài kiểm tra My Space',
		description: 'Đề kiểm tra công khai trong My Space',
		icon: 'quiz',
		archiveGroup: 'My Space Tests',
		adminHref: routes.admin.myspaceTests,
		adminPrefixes: [
			routes.admin.myspaceTests,
			routes.admin.myspaceQuestions,
			routes.admin.myspaceSubjects,
		],
		publicPrefixes: [routes.mySpaceTests, '/api/myspace-tests'],
	},
	{
		id: 'vocabulary',
		status: 'archived',
		label: 'Từ vựng',
		description: 'Kho từ vựng và cửa hàng bộ từ',
		icon: 'menu_book',
		archiveGroup: 'Vocabulary',
		adminHref: routes.admin.vocabulary,
		adminPrefixes: [routes.admin.vocabulary],
		publicPrefixes: ['/vocabulary'],
	},
	{
		id: 'lucky-card',
		status: 'archived',
		label: 'Lucky Card',
		description: 'Bộ thẻ may mắn',
		icon: 'campaign',
		archiveGroup: 'Lucky Card',
		adminHref: routes.admin.luckyCard,
		adminPrefixes: [routes.admin.luckyCard],
		publicPrefixes: [],
	},
	{
		id: 'messages',
		status: 'archived',
		label: 'Lời nhắn',
		description: 'Lời nhắn riêng qua đường dẫn /m/[slug]',
		icon: 'assignment',
		archiveGroup: 'Messages',
		adminHref: routes.admin.messages,
		adminPrefixes: [routes.admin.messages],
		publicPrefixes: [],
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
		publicPrefixes: [],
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
		publicPrefixes: [],
	},
	{
		id: 'tools-hub',
		status: 'archived',
		label: 'Công cụ (hub cũ)',
		description: 'Trang tập hợp công cụ quản trị cũ',
		icon: 'dashboard',
		archiveGroup: 'Settings',
		adminHref: routes.admin.tools,
		adminPrefixes: [routes.admin.tools],
		publicPrefixes: [],
	},
] as const;

export type OperatingModuleId = (typeof OPERATING_MODULES)[number]['id'];

export function matchesPathPrefix(pathname: string, candidate: string): boolean {
	return pathname === candidate || pathname.startsWith(`${candidate}/`);
}

function rankedPrefixes(
	kind: 'admin' | 'public',
): Array<{ area: OperatingModule; prefix: string }> {
	const ranked: Array<{ area: OperatingModule; prefix: string }> = [];
	for (const area of OPERATING_MODULES) {
		const prefixes = kind === 'admin' ? area.adminPrefixes : area.publicPrefixes;
		for (const item of prefixes) {
			ranked.push({ area, prefix: item });
		}
	}
	ranked.sort((a, b) => b.prefix.length - a.prefix.length);
	return ranked;
}

const ADMIN_PREFIXES = rankedPrefixes('admin');
const PUBLIC_PREFIXES = rankedPrefixes('public');

export function resolveModuleByAdminPath(pathname: string): OperatingModule | null {
	for (const entry of ADMIN_PREFIXES) {
		if (matchesPathPrefix(pathname, entry.prefix)) return entry.area;
	}
	return null;
}

export function resolveModuleByPublicPath(pathname: string): OperatingModule | null {
	for (const entry of PUBLIC_PREFIXES) {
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

export function isArchivedPublicPath(pathname: string): boolean {
	const area = resolveModuleByPublicPath(pathname);
	return area?.status === 'archived';
}

export function getArchivedPublicPrefixes(): string[] {
	return getArchivedModules().flatMap((area) => [...area.publicPrefixes]);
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
