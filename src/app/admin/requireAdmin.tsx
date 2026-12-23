import { redirect } from 'next/navigation';
import type { ReactElement } from 'react';

import { AdminForbidden } from '@/components/admin/AdminForbidden';
import { routes } from '@/config/routes';
import { auth } from '@/lib/auth';
import { incomingAdminPath } from '@/lib/auth/incomingPath';

/**
 * Every admin page calls this before anything else; `pageGuards.unit.test.ts` checks that. A layout
 * does not decide whether its page runs, so the check in `layout.tsx` is not enough on its own.
 *
 * Signed out: goes to sign-in. Signed in without the role: returns the screen to show instead of
 * the page. Admin: returns null.
 */
export async function requireAdmin(): Promise<ReactElement | null> {
	const session = await auth();
	if (session?.user?.role === 'admin') return null;

	const from = await incomingAdminPath();
	if (!session?.user) redirect(`${routes.login}?from=${encodeURIComponent(from)}`);
	return <AdminForbidden from={from} email={session.user.email} role={session.user.role} />;
}
