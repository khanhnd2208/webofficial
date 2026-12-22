import { redirect } from 'next/navigation';
import { Suspense } from 'react';

import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminBadge } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { auth } from '@/lib/auth';
import { getAdminUserList } from '@/services/userManagementService';
import type { UserRole } from '@/types/user';

import UsersTable from './UsersTable';

export const dynamic = 'force-dynamic';

export const metadata = { title: 'Quản lý người dùng | Admin' };

interface PageProps {
	searchParams: Promise<{
		page?: string;
		search?: string;
		role?: string;
		sortBy?: string;
		sortDir?: string;
	}>;
}

export default async function AdminUsersPage({ searchParams }: PageProps) {
	const session = await auth();
	if (session?.user?.role !== 'admin') redirect('/');

	const sp = await searchParams;
	const page = Math.max(1, parseInt(sp.page ?? '1', 10));
	const search = sp.search ?? '';
	const role = (sp.role ?? 'all') as UserRole | 'all';
	const sortBy = (sp.sortBy ?? 'createdAt') as 'createdAt' | 'name' | 'email';
	const sortDir = (sp.sortDir ?? 'desc') as 'asc' | 'desc';

	const result = await getAdminUserList({ page, pageSize: 20, search, role, sortBy, sortDir });

	return (
		<div className={styles.page}>
			<AdminPageHeader
				title="Người dùng"
				badge={<AdminBadge>{result.total.toLocaleString('vi-VN')} tài khoản</AdminBadge>}
				description="Tra cứu tài khoản đã đăng ký, phân quyền và xem lịch sử ghi danh. Người vừa được cấp quyền cần đăng xuất rồi đăng nhập lại; giao lớp cho giáo viên ở phần Thiết lập của lớp."
			/>

			<Suspense fallback={null}>
				<UsersTable
					result={result}
					currentSearch={search}
					currentRole={role}
					currentSortBy={sortBy}
					currentSortDir={sortDir}
				/>
			</Suspense>
		</div>
	);
}
