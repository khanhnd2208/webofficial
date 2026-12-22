import {
	parseJsonWithAppError,
	participationLockSchema,
	resolveSessionLifecycleAction,
	setParticipationLifecycle,
} from '@/features/teaching';
import { apiSuccess } from '@/lib/apiUtils';
import type { NextRequest } from 'next/server';
import { withSessionAccess } from '@/features/teaching/apiAccess';

export const PATCH = withSessionAccess(async (request: NextRequest, user, context) => {
	const input = await parseJsonWithAppError(participationLockSchema, request);
	const sessionId = String((await context!.params).sessionId);
	return apiSuccess(
		await setParticipationLifecycle(sessionId, resolveSessionLifecycleAction(input), user.id),
	);
});
