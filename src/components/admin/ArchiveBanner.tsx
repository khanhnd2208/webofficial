import Link from 'next/link';

import { AdminIcon } from '@/components/admin/AdminIcon';
import { routes } from '@/config/routes';

import styles from './AdminStudio.module.css';

export function ArchiveBanner() {
	return (
		<div className={styles.archive} data-testid="archive-banner" role="status">
			<div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2">
				<p className="inline-flex items-start gap-2">
					<AdminIcon name="archive" size={15} className="mt-0.5 shrink-0 text-warning" />
					<span>
						<strong className="font-semibold">Đã lưu trữ.</strong> Mục này đã ngừng dùng hằng ngày;
						dữ liệu vẫn còn và vẫn chỉnh sửa được.
					</span>
				</p>
				<Link
					href={routes.admin.home}
					className={`${styles.button} ${styles.secondary} ${styles.buttonSm}`}
					data-testid="archive-back-to-admin"
				>
					Về Tổng quan
				</Link>
			</div>
		</div>
	);
}
