import Link from 'next/link';

import { routes } from '@/config/routes';
import type { UserRole } from '@/types/user';

/** Shown to a signed-in account without the role a page needs, instead of silently sending it elsewhere. */
export function AdminForbidden({
	area = 'admin',
	from,
	email,
	role = 'student',
}: {
	/** `admin` is the admin area, `teaching` the classes a lecturer runs. */
	area?: 'admin' | 'teaching';
	/** The page to come back to after switching to another Google account. */
	from: string;
	email?: string | null;
	role?: UserRole;
}) {
	const loginHref = `${routes.login}?from=${encodeURIComponent(from)}`;
	const isLecturer = role === 'lecturer';
	return (
		<main className="flex min-h-screen flex-col items-center justify-center px-6 py-16">
			<h1 className="text-center text-2xl font-semibold tracking-tight text-foreground">
				{area === 'teaching'
					? 'Tài khoản này chưa mở được khu giảng dạy'
					: 'Khu quản trị chỉ dành cho admin'}
			</h1>
			{email ? (
				<p className="mt-3 text-center text-sm text-foreground-secondary">
					Bạn đang dùng <strong className="font-semibold text-foreground">{email}</strong>
				</p>
			) : null}
			{area === 'teaching' ? (
				<ul className="mt-5 max-w-md list-disc space-y-2 pl-5 text-sm text-foreground-secondary">
					<li>
						Giáo viên: nhờ admin cấp quyền cho đúng email này, rồi tải lại trang. Nếu quyền nằm ở
						email khác, hãy đổi tài khoản.
					</li>
					<li>Sinh viên: mở lớp bằng link giáo viên gửi, không cần quyền ở đây.</li>
				</ul>
			) : isLecturer ? (
				<p className="mt-3 max-w-md text-center text-sm text-foreground-secondary">
					Các lớp bạn phụ trách nằm ở trang Lớp của tôi.
				</p>
			) : null}
			<div className="mt-8 flex flex-wrap items-center justify-center gap-3">
				<Link
					href={isLecturer ? routes.mySpaceTeaching : routes.home}
					className="inline-flex min-h-11 items-center rounded-full bg-foreground px-5 text-sm font-semibold text-background"
				>
					{isLecturer ? 'Lớp của tôi' : 'Về trang chủ'}
				</Link>
				<Link
					href={loginHref}
					className="inline-flex min-h-11 items-center rounded-full border border-border-strong px-5 text-sm font-semibold"
				>
					Đổi tài khoản
				</Link>
			</div>
		</main>
	);
}
