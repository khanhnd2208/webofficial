import { awardRecallArenaCp, parseWithAppError, recallArenaAwardSchema } from '@/features/teaching';
import { apiSuccess } from '@/lib/apiUtils';
import type { NextRequest } from 'next/server';
import { withSessionAccess } from '@/features/teaching/apiAccess';

/** A correct answer in the recall arena: raise this week's CP, never lower it. */
export const POST = withSessionAccess(async (request: NextRequest, user, context) =>
	apiSuccess(
		await awardRecallArenaCp(
			String((await context!.params).sessionId),
			parseWithAppError(recallArenaAwardSchema, await request.json()),
			user.id,
		),
	),
);
