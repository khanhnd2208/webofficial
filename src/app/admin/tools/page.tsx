import Link from 'next/link';

import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import pageStyles from '@/components/admin/AdminPages.module.css';
import styles from '@/components/admin/AdminStudio.module.css';
import { Icon, type IconName } from '@/components/ui/Icon';
import { routes } from '@/config/routes';

export const dynamic = 'force-dynamic';

const TOOLS: ReadonlyArray<{
	href: string;
	label: string;
	description: string;
	icon: IconName;
}> = [
	{
		href: routes.admin.vocabulary,
		label: 'Từ vựng',
		description: 'Quản lý bộ từ vựng trong kho và cửa hàng.',
		icon: 'menu_book',
	},
	{
		href: routes.admin.luckyCard,
		label: 'Lucky Card',
		description: 'Tạo bộ thẻ may mắn — lật thẻ để xem nội dung bí ẩn.',
		icon: 'campaign',
	},
	{
		href: routes.admin.messages,
		label: 'Lời nhắn',
		description: 'Tạo và quản lý lời nhắn riêng qua đường dẫn /m/[slug].',
		icon: 'assignment',
	},
];

export default function ToolsPage() {
	return (
		<div className={styles.page}>
			<AdminPageHeader
				title="Công cụ"
				description="Hub công cụ quản trị cũ. Active Recall đã chuyển sang quản trị giảng dạy; các công cụ dưới đây vẫn hoạt động bình thường."
			/>

			<div className={pageStyles.directoryGrid}>
				{TOOLS.map((tool) => (
					<Link key={tool.href} href={tool.href} className={pageStyles.directoryCard}>
						<span className={styles.iconTile} aria-hidden="true">
							<Icon name={tool.icon} size={17} />
						</span>
						<div className="min-w-0 flex-1">
							<p className="text-sm font-semibold text-foreground">{tool.label}</p>
							<p className={`${styles.meta} mt-0.5`}>{tool.description}</p>
						</div>
						<Icon name="chevron_right" size={16} className={pageStyles.directoryArrow} />
					</Link>
				))}
			</div>
		</div>
	);
}
