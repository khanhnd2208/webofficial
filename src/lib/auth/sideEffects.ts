import { logAuth, newAuthCorrelationId, type AuthLogStage } from '@/lib/auth/log';

type SignInIdentity = {
	id: string;
	email: string;
	name?: string | null;
	image?: string | null;
};

async function runIsolated(
	stage: AuthLogStage,
	event: string,
	correlationId: string,
	task: () => Promise<void>,
): Promise<void> {
	try {
		await task();
		logAuth({ event, stage, ok: true, correlationId, provider: 'google' });
	} catch {
		logAuth({ event, stage, ok: false, correlationId, provider: 'google' });
	}
}

/**
 * Neither step may fail the Auth.js callback, or the other step. Both are idempotent.
 */
export async function runSignInSideEffects(user: SignInIdentity): Promise<void> {
	const correlationId = newAuthCorrelationId();

	await runIsolated('profile.sync', 'auth.side_effect', correlationId, async () => {
		const { ensureUserProfile } = await import('@/services/userProfileService');
		await ensureUserProfile({
			userId: user.id,
			email: user.email,
			name: user.name ?? '',
			image: user.image ?? undefined,
		});
	});

	// "Đăng nhập cuối" on the admin Users page.
	await runIsolated('login.record', 'auth.side_effect', correlationId, async () => {
		const { recordLogin } = await import('@/services/streakService');
		await recordLogin(user.id);
	});
}
