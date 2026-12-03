'use client';

import type { ReactNode } from 'react';

import { AdminDrawer } from '@/components/admin/AdminDrawer';

/** Analytics wrapper delegating to the unified AdminDrawer Side Peek primitive. */
export function AnalyticsDetailDrawer({
	open,
	title,
	subtitle,
	headingId,
	onClose,
	closeHref,
	closeLabel = 'Đóng chi tiết',
	children,
}: {
	open: boolean;
	title: string;
	subtitle?: string;
	headingId?: string;
	onClose?: () => void;
	closeHref?: string;
	closeLabel?: string;
	children: ReactNode;
}) {
	return (
		<AdminDrawer
			open={open}
			title={title}
			subtitle={subtitle}
			headingId={headingId}
			onClose={onClose}
			closeHref={closeHref}
			closeLabel={closeLabel}
		>
			{children}
		</AdminDrawer>
	);
}
