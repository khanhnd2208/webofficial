import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { routes } from '@/config/routes';
import { FMT2026_IS_CLOSED } from '@/features/fmt2026/availability';
import { AdminBoothPanel } from '@/features/fmt2026/components/AdminBoothPanel';
import { getAdminOverview } from '@/features/fmt2026/services/drawService';

import { requireAdmin } from '../requireAdmin';

export const dynamic = 'force-dynamic';

export default async function Fmt2026AdminPage() {
	const denied = await requireAdmin();
	if (denied) return denied;

	const overview = await getAdminOverview();

	return (
		<div className={`${styles.page} ${styles.wide}`}>
			<AdminPageHeader
				title="Quầy quà FMT 2026"
				description={
					FMT2026_IS_CLOSED
						? 'Sự kiện đã kết thúc, trang quay đã đóng. Kho quà và lịch sử bốc quà được giữ lại để xem.'
						: 'Quản lý kho quà, tổng lượt quay và mã PIN mở khóa cho máy tại booth. Chỉ lưu thời gian và món quà của từng lượt.'
				}
				actions={
					FMT2026_IS_CLOSED ? null : (
						<AdminLink href={routes.fmt2026} icon="external" tone="secondary" size="sm" external>
							Mở trang quay
						</AdminLink>
					)
				}
			/>
			<AdminBoothPanel initial={overview} />
		</div>
	);
}
