import { AdminStoreView } from '@/app/vocabulary/store/StoreClient';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import styles from '@/components/admin/AdminStudio.module.css';

export const dynamic = 'force-dynamic';

export default function AdminToolsVocabularyPage() {
	return (
		<div className={`${styles.page} ${styles.wide}`}>
			<AdminPageHeader
				title="Từ vựng"
				description="Quản lý bộ từ trong cửa hàng. Trang học viên chỉ giữ trải nghiệm cửa hàng."
			/>
			<AdminStoreView />
		</div>
	);
}
