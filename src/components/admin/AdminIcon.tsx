import { Icon, type IconName } from '@/components/ui/Icon';

const ICON_MAP = {
	overview: 'dashboard',
	website: 'globe',
	inbox: 'inbox',
	analytics: 'bar_chart',
	recallAnalytics: 'trending_up',
	archive: 'archive',
	teaching: 'school',
	courses: 'library_books',
	gift: 'workspace_premium',
	search: 'search',
	filter: 'filter_list',
	back: 'arrow_back',
	external: 'open_in_new',
	save: 'save',
	retry: 'retry',
	delete: 'delete',
	toc: 'toc',
	logout: 'logout',
	warning: 'warning',
	copy: 'content_copy',
	home: 'home',
	about: 'person',
	story: 'note',
	contact: 'mail',
	space: 'grid',
	sidebar: 'sidebar',
	close: 'close',
	menu: 'menu',
	chevronLeft: 'chevron_left',
	chevronRight: 'chevron_right',
	plus: 'add',
	check: 'check',
	edit: 'edit',
	settings: 'settings',
	users: 'groups',
	posts: 'assignment',
	keyboard: 'keyboard',
} as const satisfies Record<string, IconName>;

export type AdminIconName = keyof typeof ICON_MAP;

export function AdminIcon({
	name,
	size = 18,
	className,
}: {
	name: AdminIconName;
	size?: number;
	className?: string;
}) {
	return <Icon name={ICON_MAP[name]} size={size} className={className} data-icon={name} />;
}
