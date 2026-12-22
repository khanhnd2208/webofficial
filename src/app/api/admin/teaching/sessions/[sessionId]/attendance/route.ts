import { batchAttendanceSchema, parseWithAppError, saveAttendance } from '@/features/teaching';
import { apiSuccess } from '@/lib/apiUtils';
import type { NextRequest } from 'next/server';
import { withSessionAccess } from '@/features/teaching/apiAccess';

export const PUT = withSessionAccess(async (request: NextRequest, user, context) =>
	apiSuccess(
		await saveAttendance(
			String((await context!.params).sessionId),
			parseWithAppError(batchAttendanceSchema, await request.json()),
			user.id,
		),
	),
);
