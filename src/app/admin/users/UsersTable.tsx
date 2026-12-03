'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useState, useTransition } from 'react';

import { AdminEmptyState } from '@/components/admin/AdminPageHeader';
import pageStyles from '@/components/admin/AdminPages.module.css';
import { AdminButton, AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { Icon } from '@/components/ui/Icon';
import { adminFetch } from '@/lib/admin/client';
import type { UserListItem, UserListResult } from '@/services/userManagementService';
import type { UserRole } from '@/types/user';
import { formatDistanceToNow } from '@/utils/formatDate';

import UserDetailPanel from './UserDetailPanel';

interface Props {
	result: UserListResult;
	currentSearch: string;
	currentRole: UserRole | 'all';
	currentSortBy: 'createdAt' | 'name' | 'email';
	currentSortDir: 'asc' | 'desc';
}

const ROLE_TABS: ReadonlyArray<{ value: UserRole | 'all'; label: string }> = [
	{ value: 'all', label: 'Tất cả' },
	{ value: 'student', label: 'Người dùng' },
	{ value: 'admin', label: 'Admin' },
];

function SortIcon({
	field,
	currentSortBy,
	currentSortDir,
}: {
	field: string;
	currentSortBy: string;
	currentSortDir: string;
}) {
	if (currentSortBy !== field) return <span className="text-muted opacity-45">↕</span>;
	return <span className="text-foreground">{currentSortDir === 'desc' ? '↓' : '↑'}</span>;
}

export default function UsersTable({
	result,
	currentSearch,
	currentRole,
	currentSortBy,
	currentSortDir,
}: Props) {
	const router = useRouter();
	const pathname = usePathname();
	const [isPending, startTransition] = useTransition();
	const [search, setSearch] = useState(currentSearch);
	const [selectedUser, setSelectedUser] = useState<UserListItem | null>(null);

	function buildUrl(params: Record<string, string>) {
		const sp = new URLSearchParams({
			role: currentRole,
			search: currentSearch,
			sortBy: currentSortBy,
			sortDir: currentSortDir,
			page: '1',
			...params,
		});
		return `${pathname}?${sp.toString()}`;
	}

	function navigate(params: Record<string, string>) {
		startTransition(() => router.push(buildUrl(params)));
	}

	function handleSearchSubmit(e: React.FormEvent) {
		e.preventDefault();
		navigate({ search });
	}

	function toggleSort(field: 'createdAt' | 'name' | 'email') {
		const newDir = currentSortBy === field && currentSortDir === 'desc' ? 'asc' : 'desc';
		navigate({ sortBy: field, sortDir: newDir });
	}

	const handleRoleChange = useCallback(
		async (userId: string, newRole: UserRole) => {
			await adminFetch(`/api/admin/users/${userId}/role`, {
				method: 'PATCH',
				body: JSON.stringify({ role: newRole }),
			});
			startTransition(() => router.refresh());
		},
		[router],
	);

	return (
		<>
			<div className={`${pageStyles.inboxShell} ${isPending ? 'opacity-65' : ''}`}>
				<nav aria-label="Lọc theo vai trò" className={pageStyles.inboxTabsBar}>
					{ROLE_TABS.map((tab) => (
						<Link
							key={tab.value}
							href={buildUrl({ role: tab.value, page: '1' })}
							className={pageStyles.inboxTab}
							aria-current={currentRole === tab.value ? 'true' : undefined}
						>
							{tab.label}
						</Link>
					))}
				</nav>

				<form onSubmit={handleSearchSubmit} className={pageStyles.inboxFilterRow}>
					<label className={pageStyles.inboxSearchBox}>
						<span className="sr-only">Tìm tên hoặc email</span>
						<Icon name="search" size={14} className={pageStyles.inboxSearchIcon} />
						<input
							type="text"
							value={search}
							onChange={(e) => setSearch(e.target.value)}
							placeholder="Tìm tên hoặc email…"
							className={pageStyles.inboxSearchInput}
						/>
					</label>
					<AdminButton type="submit" tone="secondary" size="sm">
						Tìm
					</AdminButton>
					{(currentSearch || currentRole !== 'all') && (
						<AdminLink href="/admin/users" tone="quiet" size="sm">
							Xoá lọc
						</AdminLink>
					)}
					<span className={pageStyles.inboxCountMeta}>
						{result.users.length} / {result.total.toLocaleString('vi-VN')} tài khoản
					</span>
				</form>

				{result.users.length === 0 ? (
					<div className="p-6">
						<AdminEmptyState
							icon="users"
							title="Không tìm thấy người dùng nào"
							description="Thử đổi bộ lọc vai trò hoặc từ khoá tìm kiếm."
						/>
					</div>
				) : (
					<div className={pageStyles.inboxTableFlush}>
						<table className={styles.table}>
							<thead>
								<tr>
									<th>
										<button
											type="button"
											onClick={() => toggleSort('name')}
											className="inline-flex items-center gap-1.5 font-medium text-muted hover:text-foreground"
										>
											Người dùng
											<SortIcon
												field="name"
												currentSortBy={currentSortBy}
												currentSortDir={currentSortDir}
											/>
										</button>
									</th>
									<th>Vai trò</th>
									<th className={`${styles.numeric} hidden sm:table-cell`}>Từ vựng</th>
									<th className={`${styles.numeric} hidden md:table-cell`}>Streak</th>
									<th className={`${styles.numeric} hidden lg:table-cell`}>
										<button
											type="button"
											onClick={() => toggleSort('createdAt')}
											className="ml-auto inline-flex items-center gap-1.5 font-medium text-muted hover:text-foreground"
										>
											Ngày đăng ký
											<SortIcon
												field="createdAt"
												currentSortBy={currentSortBy}
												currentSortDir={currentSortDir}
											/>
										</button>
									</th>
									<th aria-label="Chi tiết" />
								</tr>
							</thead>
							<tbody>
								{result.users.map((u) => (
									<UserRow
										key={u.id}
										user={u}
										isSelected={selectedUser?.id === u.id}
										onSelect={() => setSelectedUser(selectedUser?.id === u.id ? null : u)}
										onRoleChange={handleRoleChange}
									/>
								))}
							</tbody>
						</table>
					</div>
				)}

				{result.totalPages > 1 ? (
					<nav aria-label="Phân trang" className={pageStyles.inboxFooter}>
						<span className={styles.meta}>
							Trang {result.page}/{result.totalPages} · {result.total.toLocaleString('vi-VN')} người
							dùng
						</span>
						<div className="flex items-center gap-1.5">
							{result.page > 1 ? (
								<AdminLink href={buildUrl({ page: String(result.page - 1) })} size="sm">
									← Trước
								</AdminLink>
							) : null}
							{result.page < result.totalPages ? (
								<AdminLink href={buildUrl({ page: String(result.page + 1) })} size="sm">
									Sau →
								</AdminLink>
							) : null}
						</div>
					</nav>
				) : null}
			</div>

			{selectedUser ? (
				<UserDetailPanel
					userId={selectedUser.id}
					userSummary={selectedUser}
					onClose={() => setSelectedUser(null)}
					onRoleChange={handleRoleChange}
				/>
			) : null}
		</>
	);
}

function UserRow({
	user,
	isSelected,
	onSelect,
	onRoleChange,
}: {
	user: UserListItem;
	isSelected: boolean;
	onSelect: () => void;
	onRoleChange: (id: string, role: UserRole) => void;
}) {
	const [roleChanging, setRoleChanging] = useState(false);

	async function handleRole(e: React.ChangeEvent<HTMLSelectElement>) {
		e.stopPropagation();
		setRoleChanging(true);
		await onRoleChange(user.id, e.target.value as UserRole);
		setRoleChanging(false);
	}

	return (
		<tr onClick={onSelect} className={`cursor-pointer ${isSelected ? 'bg-accent-subtle/60' : ''}`}>
			<td>
				<div className="flex min-w-0 items-center gap-2.5">
					{user.image ? (
						<img
							src={user.image}
							alt={user.name}
							className="h-7 w-7 shrink-0 rounded-full border border-border object-cover"
						/>
					) : (
						<span className={styles.avatar} aria-hidden="true">
							{user.name.charAt(0).toUpperCase()}
						</span>
					)}
					<div className="min-w-0">
						<p className="truncate font-semibold text-foreground">{user.name}</p>
						<p className={`${styles.meta} truncate`}>{user.email}</p>
					</div>
				</div>
			</td>
			<td onClick={(e) => e.stopPropagation()}>
				<select
					aria-label={`Vai trò của ${user.name}`}
					value={user.role}
					onChange={handleRole}
					disabled={roleChanging}
					className={pageStyles.inlineSelect}
				>
					{(['student', 'admin'] as UserRole[]).map((r) => (
						<option key={r} value={r}>
							{r === 'admin' ? 'Admin' : 'Người dùng'}
						</option>
					))}
				</select>
			</td>
			<td className={`${styles.numeric} hidden sm:table-cell`}>
				<span className="font-medium text-foreground">{user.vocabSetCount}</span>
			</td>
			<td className={`${styles.numeric} hidden md:table-cell`}>
				<span className={user.currentStreak > 0 ? 'font-semibold text-warning' : 'text-muted'}>
					{user.currentStreak > 0 ? `${user.currentStreak} ngày` : '—'}
				</span>
			</td>
			<td className={`${styles.numeric} hidden text-xs text-muted lg:table-cell`}>
				{user.createdAt ? formatDistanceToNow(user.createdAt) : '—'}
			</td>
			<td className={styles.numeric}>
				<Icon name="chevron_right" size={15} className="inline-block text-muted" />
			</td>
		</tr>
	);
}
