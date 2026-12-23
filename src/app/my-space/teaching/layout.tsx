import Link from 'next/link';
import type { ReactNode } from 'react';
import { SurfaceTheme } from '@/components/ui/SurfaceTheme';
import { redirect } from 'next/navigation';

import { AdminForbidden } from '@/components/admin/AdminForbidden';
import SiteAuthChip from '@/components/site/SiteAuthChip';
import { TeachingAccessProvider } from '@/components/teaching/TeachingAccess';
import { TeachingRoleGranted } from '@/components/teaching/TeachingRoleGranted';
import { teachingViewer } from '@/features/teaching/domain/viewer';
import { TeachingPopoverRoot } from '@/components/teaching/TeachingPopover';
import { Icon } from '@/components/ui/Icon';
import { routes } from '@/config/routes';
import { SITE_NAME } from '@/config/site';
import { auth } from '@/lib/auth';
import { incomingTeachingPath } from '@/lib/auth/incomingPath';
import { isLecturer } from '@/services/userManagementService';

export default async function MySpaceTeachingLayout({ children }: { children: ReactNode }) {
	const session = await auth();
	const from = await incomingTeachingPath();
	if (!session?.user) {
		redirect(`${routes.login}?from=${encodeURIComponent(from)}`);
	}
	const viewer = teachingViewer(session.user);
	if (!viewer) {
		// The session rereads the role every few minutes; until then a new lecturer looks like a student.
		if (session.user.id && (await isLecturer(session.user.id))) {
			return <TeachingRoleGranted from={from} />;
		}
		return <AdminForbidden area="teaching" from={from} email={session.user.email} />;
	}

	return (
		<SurfaceTheme surface="teaching" className="mc mc-studio min-h-svh bg-canvas text-ink">
			<TeachingAccessProvider isAdmin={viewer.isAdmin}>
				<TeachingPopoverRoot>
					{/* Slim workspace utility bar: quiet site orientation on the left, account menu on the right. */}
					<div className="border-b border-mc-rule/60 bg-paper/80 backdrop-blur-sm">
						<div className="mx-auto flex min-h-12 w-full max-w-[92rem] items-center justify-between gap-3 px-4 sm:px-6">
							<nav
								aria-label="Không gian làm việc"
								className="flex min-w-0 items-center gap-1.5 text-xs font-medium text-ink-secondary"
							>
								<Link
									href={routes.home}
									className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap font-semibold text-ink transition-colors hover:text-accent"
								>
									{SITE_NAME}
								</Link>
								<Icon name="chevron_right" size={14} className="shrink-0 opacity-45" />
								<Link
									href={routes.mySpaceTeaching}
									className="inline-flex min-h-11 min-w-0 items-center truncate transition-colors hover:text-ink"
								>
									Giảng dạy
								</Link>
							</nav>
							<SiteAuthChip variant="bar" />
						</div>
					</div>
					<main className="mx-auto w-full max-w-[92rem] px-4 sm:px-6">{children}</main>
				</TeachingPopoverRoot>
			</TeachingAccessProvider>
		</SurfaceTheme>
	);
}
