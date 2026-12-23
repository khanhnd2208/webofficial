'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useState, useTransition } from 'react';

import { AdminEmptyState } from '@/components/admin/AdminPageHeader';
import pageStyles from '@/components/admin/AdminPages.module.css';
import { AdminButton, AdminLink } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { useAdminConfirm } from '@/components/admin/useAdminConfirm';
import { Icon } from '@/components/ui/Icon';
import { adminFetch } from '@/lib/admin/client';
import type { UserListItem, UserListResult } from '@/services/userManagementService';
import { USER_ROLE_LABEL, USER_ROLES, type UserRole } from '@/types/user';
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
	...USER_ROLES.map((value) => ({ value, label: USER_ROLE_LABEL[value] })),
];

/** What the admin should know before a role change that opens or closes a lot. */
function roleChangeWarning(user: UserListItem, newRole: UserRole) {
	const classes = user.teachingClasses;
	const handover = classes.length
		? ` ${classes.length} lớp đang phụ trách (${classes.map((item) => item.label).join(', ')}) sẽ về lại admin; điểm và lịch sử giữ nguyên.`
		: '';
	if (newRole === 'admin') {
		return {
			title: `Cấp quyền Admin cho ${user.name}?`,
			description: `Admin mở được mọi lớp, thông tin riêng của sinh viên và trang phân quyền này. Để dạy lớp, vai trò Giáo viên là đủ.${handover}`,
			confirmLabel: 'Cấp quyền Admin',
			tone: 'danger' as const,
		};
	}
	if (user.role === 'admin') {
		return {
			title: `Bỏ quyền Admin của ${user.name}?`,
			description: `Người này sẽ có vai trò ${USER_ROLE_LABEL[newRole]} và không mở được khu quản trị nữa.`,
			confirmLabel: 'Bỏ quyền Admin',
			tone: 'danger' as const,
		};
	}
	if (user.role === 'lecturer' && classes.length) {
		return {
			title: `Bỏ quyền giáo viên của ${user.name}?`,
			description: `Người này mất quyền vào lớp ngay.${handover}`,
			confirmLabel: 'Bỏ quyền giáo viên',
			tone: 'danger' as const,
		};
	}
	return null;
}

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
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [notice, setNotice] = useState<{ text: string; error: boolean } | null>(null);
	const { confirm, dialog } = useAdminConfirm();
	const selectedUser = result.users.find((user) => user.id === selectedId) ?? null;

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
		async (user: UserListItem, newRole: UserRole) => {
			setNotice(null);
			const warning = roleChangeWarning(user, newRole);
			if (warning && !(await confirm(warning))) return false;
			try {
				await adminFetch(`/api/admin/users/${user.id}/role`, {
					method: 'PATCH',
					body: JSON.stringify({ role: newRole }),
				});
			} catch (reason) {
				setNotice({
					error: true,
					text: reason instanceof Error ? reason.message : 'Không đổi được vai trò',
				});
				return false;
			}
			setNotice({
				error: false,
				text:
					newRole === 'lecturer'
						? `${user.name} đã là giáo viên. Tiếp theo: mở lớp, vào Quản lý, chọn Thiết lập rồi giao lớp.`
						: `${user.name} giờ có vai trò ${USER_ROLE_LABEL[newRole]}.`,
			});
			startTransition(() => router.refresh());
			return true;
		},
		[confirm, router],
	);

	return (
		<>
			{dialog}
			{notice ? (
				<p
					role={notice.error ? 'alert' : 'status'}
					className={`${styles.feedback} mb-3`}
					data-error={notice.error}
				>
					{notice.text}
				</p>
			) : null}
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
										isSelected={selectedId === u.id}
										onSelect={() => setSelectedId(selectedId === u.id ? null : u.id)}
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
					key={selectedUser.id}
					userSummary={selectedUser}
					onClose={() => setSelectedId(null)}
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
	onRoleChange: (user: UserListItem, role: UserRole) => Promise<boolean>;
}) {
	const [roleChanging, setRoleChanging] = useState(false);

	async function handleRole(e: React.ChangeEvent<HTMLSelectElement>) {
		e.stopPropagation();
		setRoleChanging(true);
		await onRoleChange(user, e.target.value as UserRole);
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
						{user.teachingClasses.length ? (
							<p className={`${styles.meta} truncate`}>
								Phụ trách {user.teachingClasses.length} lớp
							</p>
						) : null}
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
					{USER_ROLES.map((r) => (
						<option key={r} value={r}>
							{USER_ROLE_LABEL[r]}
						</option>
					))}
				</select>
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
