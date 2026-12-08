import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { routes } from '@/config/routes';
import { AdminBoothPanel } from '@/features/fmt2026/components/AdminBoothPanel';
import { getAdminOverview } from '@/features/fmt2026/services/drawService';

export const dynamic = 'force-dynamic';

export default async function Fmt2026AdminPage() {
	const overview = await getAdminOverview();

	return (
		<div className={`${styles.page} ${styles.wide}`}>
			<AdminPageHeader
				title="Quầy quà FMT 2026"
				description="Quản lý kho quà, tổng lượt quay và mã PIN mở khóa cho máy tại booth. Chỉ lưu thời gian và món quà của từng lượt."
				actions={
					<AdminLink href={routes.fmt2026} icon="external" tone="secondary" size="sm" external>
						Mở trang quay
					</AdminLink>
				}
			/>
			<AdminBoothPanel initial={overview} />
		</div>
	);
}
