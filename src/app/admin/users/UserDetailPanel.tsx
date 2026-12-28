'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { AdminDrawer } from '@/components/admin/AdminDrawer';
import pageStyles from '@/components/admin/AdminPages.module.css';
import { AdminBadge } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { routes } from '@/config/routes';
import { adminFetch } from '@/lib/admin/client';
import type { UserDetail, UserListItem } from '@/services/userManagementService';
import { USER_ROLE_LABEL, USER_ROLES, type UserRole } from '@/types/user';
import { formatDate, formatDateTime, formatDistanceToNow } from '@/utils/formatDate';

interface Props {
	userSummary: UserListItem;
	onClose: () => void;
	onRoleChange: (user: UserListItem, role: UserRole) => Promise<boolean>;
}

export default function UserDetailPanel({ userSummary, onClose, onRoleChange }: Props) {
	const userId = userSummary.id;
	const [detail, setDetail] = useState<UserDetail | null>(null);
	const [loading, setLoading] = useState(true);
	const [roleChanging, setRoleChanging] = useState(false);

	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect
		setLoading(true);
		setDetail(null);
		void adminFetch<UserDetail>(`/api/admin/users/${userId}`)
			.then((data) => {
				setDetail(data);
				setLoading(false);
			})
			.catch(() => setLoading(false));
	}, [userId]);

	async function handleRoleChange(e: React.ChangeEvent<HTMLSelectElement>) {
		const newRole = e.target.value as UserRole;
		setRoleChanging(true);
		await onRoleChange(userSummary, newRole);
		setRoleChanging(false);
	}

	const activeEnrollments = detail?.enrollments.filter((e) => e.status === 'ACTIVE') ?? [];
	const revokedEnrollments = detail?.enrollments.filter((e) => e.status !== 'ACTIVE') ?? [];

	return (
		<AdminDrawer
			open
			size="sm"
			title={userSummary.name}
			subtitle={userSummary.email}
			onClose={onClose}
			closeLabel="Đóng chi tiết người dùng"
		>
			<div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface-secondary px-3.5 py-3">
				<div className="flex items-center gap-3 min-w-0">
					{userSummary.image ? (
						<img
							src={userSummary.image}
							alt={userSummary.name}
							className="h-10 w-10 shrink-0 rounded-full border border-border object-cover"
						/>
					) : (
						<span className={styles.avatar} aria-hidden="true">
							{userSummary.name.charAt(0).toUpperCase()}
						</span>
					)}
					<div className="min-w-0">
						<p className="text-xs font-medium text-foreground">Vai trò hệ thống</p>
						<p className={styles.meta}>
							{userSummary.createdAt
								? `Đăng ký ${formatDistanceToNow(userSummary.createdAt)}`
								: 'Tài khoản cũ'}
						</p>
					</div>
				</div>
				<select
					aria-label="Vai trò người dùng"
					value={userSummary.role}
					onChange={handleRoleChange}
					disabled={roleChanging}
					className={pageStyles.inlineSelect}
				>
					{USER_ROLES.map((r) => (
						<option key={r} value={r}>
							{USER_ROLE_LABEL[r]}
						</option>
					))}
				</select>
			</div>

			{userSummary.role === 'lecturer' ? (
				<section aria-label="Lớp phụ trách">
					<h3 className="text-xs font-semibold text-muted">Lớp phụ trách</h3>
					{userSummary.teachingClasses.length ? (
						<ul className="mt-2 divide-y divide-border border-y border-border text-sm">
							{userSummary.teachingClasses.map((item) => (
								<li key={item.id}>
									<Link
										href={routes.mySpaceTeachingClassTab(item.id, 'setup')}
										className="flex min-h-11 items-center justify-between gap-3 font-medium text-foreground hover:text-accent"
									>
										<span>{item.label}</span>
										{item.archived ? <AdminBadge>Lưu trữ</AdminBadge> : null}
									</Link>
								</li>
							))}
						</ul>
					) : (
						<p className="mt-2 text-sm text-muted">
							Chưa có lớp nào. Mở một lớp ở{' '}
							<Link href={routes.mySpaceTeaching} className="font-medium text-accent">
								Lớp & môn học
							</Link>
							, vào Quản lý, chọn Thiết lập để giao.
						</p>
					)}
				</section>
			) : null}

			{loading ? (
				<div className="space-y-2.5">
					{[1, 2, 3].map((i) => (
						<div key={i} className={`${styles.skeleton} h-14 w-full`} />
					))}
				</div>
			) : detail ? (
				<>
					<dl className="grid grid-cols-3 gap-2.5">
						<div className="rounded-lg border border-border bg-surface p-3 text-center">
							<dt className={styles.meta}>Đang học</dt>
							<dd className="mt-1 text-lg font-semibold tabular-nums text-accent">
								{activeEnrollments.length}
							</dd>
						</div>
						<div className="rounded-lg border border-border bg-surface p-3 text-center">
							<dt className={styles.meta}>Tổng khóa</dt>
							<dd className="mt-1 text-lg font-semibold tabular-nums text-foreground">
								{detail.enrollments.length}
							</dd>
						</div>
						<div className="rounded-lg border border-border bg-surface p-3 text-center">
							<dt className={styles.meta}>Đã hủy</dt>
							<dd className="mt-1 text-lg font-semibold tabular-nums text-muted">
								{revokedEnrollments.length}
							</dd>
						</div>
					</dl>

					<section aria-label="Thông tin tài khoản">
						<h3 className="text-xs font-semibold text-muted">Thông tin tài khoản</h3>
						<dl className="mt-2 divide-y divide-border border-y border-border text-sm">
							<div className="flex items-center justify-between py-2">
								<dt className="text-muted">Ngày đăng ký</dt>
								<dd className="font-medium tabular-nums text-foreground">
									{detail.createdAt ? formatDateTime(detail.createdAt) : '—'}
								</dd>
							</div>
							<div className="flex items-center justify-between py-2">
								<dt className="text-muted">Cập nhật lần cuối</dt>
								<dd className="font-medium tabular-nums text-foreground">
									{detail.updatedAt ? formatDateTime(detail.updatedAt) : '—'}
								</dd>
							</div>
							<div className="flex items-center justify-between py-2">
								<dt className="text-muted">Đăng nhập cuối</dt>
								<dd className="font-medium tabular-nums text-foreground">
									{detail.lastLoginDate ? formatDate(detail.lastLoginDate) : '—'}
								</dd>
							</div>
						</dl>
					</section>

					{activeEnrollments.length > 0 ? (
						<section aria-label="Khóa học đang ghi danh" className="space-y-2">
							<h3 className="text-xs font-semibold text-muted">Khóa học đang ghi danh</h3>
							{activeEnrollments.map((e) => {
								const pct =
									e.totalLessons > 0 ? Math.round((e.completedLessons / e.totalLessons) * 100) : 0;
								return (
									<div
										key={e.id}
										className="space-y-2 rounded-lg border border-border bg-surface p-3"
									>
										<div className="flex items-center justify-between gap-2">
											<p className="truncate text-sm font-semibold text-foreground">
												{e.courseTitle}
											</p>
											<AdminBadge tone="success" dot>
												Đang học
											</AdminBadge>
										</div>
										<div className="flex items-baseline justify-between text-xs text-muted tabular-nums">
											<span>
												{e.completedLessons}/{e.totalLessons} bài
											</span>
											<span className="font-medium text-foreground">{pct}%</span>
										</div>
										<div className={pageStyles.progressTrack}>
											<div className={pageStyles.progressFill} style={{ width: `${pct}%` }} />
										</div>
										<p className={styles.meta}>Ghi danh {formatDistanceToNow(e.enrolledAt)}</p>
									</div>
								);
							})}
						</section>
					) : null}

					{revokedEnrollments.length > 0 ? (
						<section aria-label="Ghi danh đã hủy" className="space-y-2">
							<h3 className="text-xs font-semibold text-muted">Ghi danh đã hủy</h3>
							{revokedEnrollments.map((e) => (
								<div
									key={e.id}
									className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2"
								>
									<p className="truncate text-sm text-foreground">{e.courseTitle}</p>
									<AdminBadge>Đã hủy</AdminBadge>
								</div>
							))}
						</section>
					) : null}

					{detail.enrollments.length === 0 ? (
						<p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">
							Người dùng chưa ghi danh khóa học nào.
						</p>
					) : null}
				</>
			) : (
				<p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">
					Không thể tải thông tin chi tiết.
				</p>
			)}
		</AdminDrawer>
	);
}
