import Link from 'next/link';

import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import pageStyles from '@/components/admin/AdminPages.module.css';
import { AdminBadge } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { Icon } from '@/components/ui/Icon';
import { getArchivedModules, type OperatingModule } from '@/config/moduleRegistry';

export const dynamic = 'force-dynamic';

type ArchiveCategory = {
	id: string;
	title: string;
	description: string;
	moduleIds: readonly string[];
};

const CATEGORIES: readonly ArchiveCategory[] = [
	{
		id: 'events',
		title: 'Sự kiện & Khảo sát',
		description: 'Dữ liệu quiz và phản hồi sau các workshop đã kết thúc.',
		moduleIds: ['unreleased-quiz', 'unreleased-gift'],
	},
	{
		id: 'content-learning',
		title: 'Nội dung & Hệ thống học tập cũ',
		description: 'Bài viết, My Class, bài kiểm tra My Space và kho từ vựng.',
		moduleIds: ['posts', 'my-class', 'myspace-tests', 'vocabulary'],
	},
	{
		id: 'tools-system',
		title: 'Công cụ & Hệ thống',
		description: 'Người dùng, lời nhắn riêng, Lucky Card, thư viện tệp và cài đặt.',
		moduleIds: ['users', 'messages', 'lucky-card', 'media', 'settings', 'tools-hub'],
	},
];

export default function AdminArchivePage() {
	const modules = getArchivedModules();
	const byId = new Map<string, OperatingModule>(modules.map((m) => [m.id, m]));
	const assigned = new Set<string>();

	const sections = CATEGORIES.map((category) => {
		const items = category.moduleIds
			.map((id) => byId.get(id))
			.filter((item): item is OperatingModule => Boolean(item));
		for (const item of items) assigned.add(item.id);
		return { ...category, items };
	});

	const leftover = modules.filter((m) => !assigned.has(m.id));
	if (leftover.length > 0) {
		sections[sections.length - 1]!.items.push(...leftover);
	}

	return (
		<div className={styles.page}>
			<AdminPageHeader
				title="Kho lưu trữ"
				badge={<AdminBadge>{modules.length} module</AdminBadge>}
				description="Các module đã ngừng dùng hằng ngày. Dữ liệu vẫn được giữ nguyên và có thể mở xem hoặc chỉnh sửa bất cứ lúc nào."
			/>

			<div className="space-y-7">
				{sections
					.filter((section) => section.items.length > 0)
					.map((section) => (
						<section key={section.id} aria-label={section.title}>
							<div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
								<div>
									<h2 className="text-sm font-semibold text-foreground">{section.title}</h2>
									<p className={styles.meta}>{section.description}</p>
								</div>
								<span className={`${styles.meta} tabular-nums`}>{section.items.length} mục</span>
							</div>
							<div className={pageStyles.directoryGrid}>
								{section.items.map((module) => (
									<Link
										key={module.id}
										href={module.adminHref}
										className={pageStyles.directoryCard}
									>
										<span className={styles.iconTile} aria-hidden="true">
											<Icon name={module.icon} size={17} />
										</span>
										<div className="min-w-0 flex-1">
											<p className="text-sm font-semibold text-foreground">{module.label}</p>
											<p className={`${styles.meta} mt-0.5 line-clamp-2`}>{module.description}</p>
										</div>
										<Icon name="chevron_right" size={16} className={pageStyles.directoryArrow} />
									</Link>
								))}
							</div>
						</section>
					))}
			</div>
		</div>
	);
}
