'use client';

import { getSession, useSession } from 'next-auth/react';
import { useEffect, useRef, useState } from 'react';

import { signOutTo } from '@/lib/auth/signOutTo';

const ATTEMPTS = 5;
const SETTLE_MS = 400;

/**
 * The page reads the session several times while it opens. A slow read that started with the old
 * cookie can overwrite the renewed one, so check what the cookie says afterwards and try again.
 */
async function renewRole(update: (data: object) => Promise<unknown>): Promise<boolean> {
	for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
		try {
			// The empty object matters: without data next-auth only re-reads the old role.
			await update({});
			await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
			const role = (await getSession())?.user?.role;
			if (role === 'lecturer' || role === 'admin') return true;
		} catch {
			// Try again; the caller offers a fresh sign-in when every attempt fails.
		}
	}
	return false;
}

/**
 * Shown when the admin has just made this account a lecturer but the session still says student.
 * It renews the session and opens the workspace, so nobody has to sign out and in again.
 */
export function TeachingRoleGranted({ from }: { from: string }) {
	const { status, update } = useSession();
	const [failed, setFailed] = useState(false);
	const started = useRef(false);

	useEffect(() => {
		// `update` does nothing while the session is still loading.
		if (status !== 'authenticated' || started.current) return;
		started.current = true;
		void renewRole(update).then((renewed) => {
			// A full load, so every part of the page reads the new session.
			if (renewed) window.location.replace(from);
			else setFailed(true);
		});
	}, [from, status, update]);

	return (
		<main className="flex min-h-screen flex-col items-center justify-center px-6 py-16 text-center">
			<h1 className="text-2xl font-semibold tracking-tight text-foreground">
				Bạn đã có quyền giáo viên
			</h1>
			<p role="status" className="mt-3 max-w-md text-sm text-foreground-secondary">
				{failed
					? 'Phiên đăng nhập chưa nhận quyền mới. Đăng nhập lại để vào lớp của bạn.'
					: 'Đang mở lớp của bạn…'}
			</p>
			{failed ? (
				<button
					type="button"
					onClick={() => void signOutTo(from)}
					className="mt-8 inline-flex min-h-11 items-center rounded-full bg-foreground px-5 text-sm font-semibold text-background"
				>
					Đăng nhập lại
				</button>
			) : null}
		</main>
	);
}
