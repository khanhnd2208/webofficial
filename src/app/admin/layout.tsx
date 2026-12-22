import { cookies } from 'next/headers';

import AdminShell from '@/components/admin/AdminShell';
import { countNewInquiries } from '@/services/adminDashboardService';

import { requireAdmin } from './requireAdmin';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
	const denied = await requireAdmin();
	if (denied) return denied;

	const [cookieStore, newInquiries] = await Promise.all([
		cookies(),
		// The badge is a hint; a database hiccup must not take the whole admin down.
		countNewInquiries().catch(() => 0),
	]);
	const sidebarCollapsed = cookieStore.get('admin-sidebar-collapsed')?.value === '1';
	return (
		<AdminShell sidebarCollapsed={sidebarCollapsed} newInquiries={newInquiries}>
			{children}
		</AdminShell>
	);
}
