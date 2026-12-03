/**
 * Shared placeholder for admin surfaces not yet built in later phases.
 */

import { AdminEmptyState, AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { routes } from '@/config/routes';

export function AdminComingSoon({
	title,
	description,
	backHref = routes.admin.home,
	backLabel = 'Về Tổng quan',
}: {
	title: string;
	description: string;
	backHref?: string;
	backLabel?: string;
}) {
	return (
		<div className={styles.page}>
			<AdminPageHeader
				title={title}
				description={description}
				actions={
					<AdminLink href={backHref} icon="back" tone="quiet" size="sm">
						{backLabel}
					</AdminLink>
				}
			/>
			<AdminEmptyState
				icon="settings"
				title="Đang trong lộ trình hoàn thiện"
				description="Chức năng này sẽ được mở khóa khi hoàn tất các module vận hành chính."
			/>
		</div>
	);
}
