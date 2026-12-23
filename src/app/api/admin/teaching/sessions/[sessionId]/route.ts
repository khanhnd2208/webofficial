import { parseWithAppError, updateSession, updateSessionSchema } from '@/features/teaching';
import { apiSuccess } from '@/lib/apiUtils';
import type { NextRequest } from 'next/server';
import { withSessionAccess } from '@/features/teaching/apiAccess';

export const PATCH = withSessionAccess(async (request: NextRequest, _user, context) =>
	apiSuccess(
		await updateSession(
			String((await context!.params).sessionId),
			parseWithAppError(updateSessionSchema, await request.json()),
		),
	),
);
