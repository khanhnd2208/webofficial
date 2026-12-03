import styles from '@/components/admin/AdminStudio.module.css';
import workspaceStyles from '@/components/admin/AdminWorkspace.module.css';

export default function AdminLoading() {
	return (
		<div className={styles.page} aria-busy="true" aria-label="Đang tải khu vực quản trị">
			<div className={styles.stack}>
				<div className={`${styles.skeleton} h-7 w-44`} />
				<div className={workspaceStyles.kpiStrip} data-cols={4}>
					{[1, 2, 3, 4].map((item) => (
						<div key={item} className={styles.panel}>
							<div className={`${styles.skeleton} h-3.5 w-24`} />
							<div className={`${styles.skeleton} mt-3 h-7 w-16`} />
							<div className={`${styles.skeleton} mt-3 h-3 w-32`} />
						</div>
					))}
				</div>
				<div className={styles.overview}>
					{[1, 2].map((item) => (
						<div key={item} className={styles.panel}>
							<div className={`${styles.skeleton} h-4 w-32`} />
							<div className={`${styles.skeleton} mt-4 h-12 w-full`} />
							<div className={`${styles.skeleton} mt-3 h-12 w-full`} />
						</div>
					))}
				</div>
			</div>
		</div>
	);
}
