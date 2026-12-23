import { startAttendance } from '@/features/teaching';
import { apiSuccess } from '@/lib/apiUtils';
import type { NextRequest } from 'next/server';
import { withSessionAccess } from '@/features/teaching/apiAccess';

export const POST = withSessionAccess(async (_request: NextRequest, user, context) =>
	apiSuccess(await startAttendance(String((await context!.params).sessionId), user.id)),
);
