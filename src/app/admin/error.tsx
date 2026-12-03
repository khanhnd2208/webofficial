'use client';

import Link from 'next/link';
import { useEffect } from 'react';

import { AdminErrorState } from '@/components/admin/AdminPageHeader';
import styles from '@/components/admin/AdminStudio.module.css';
import { routes } from '@/config/routes';

export default function AdminError({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	useEffect(() => {
		console.error(error);
	}, [error]);

	return (
		<div className={styles.page}>
			<div className="mx-auto max-w-xl py-8">
				<AdminErrorState
					title="Không tải được khu vực admin"
					description="Thao tác thất bại. Bạn có thể thử lại hoặc quay về tổng quan."
					requestId={error.digest}
					onRetry={reset}
				/>
				<p className="mt-5 text-center">
					<Link href={routes.admin.home} className={`${styles.button} ${styles.quiet}`}>
						← Về Tổng quan
					</Link>
				</p>
			</div>
		</div>
	);
}
