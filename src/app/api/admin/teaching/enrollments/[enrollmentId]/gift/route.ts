import { giftDeltaSchema, parseWithAppError, updateGift } from '@/features/teaching';
import { apiSuccess } from '@/lib/apiUtils';
import type { NextRequest } from 'next/server';
import { withEnrollmentAccess } from '@/features/teaching/apiAccess';

export const PATCH = withEnrollmentAccess(async (request: NextRequest, _user, context) => {
	const input = parseWithAppError(giftDeltaSchema, await request.json());
	const enrollmentId = String((await context!.params).enrollmentId);
	return apiSuccess(await updateGift(enrollmentId, input.delta));
});
