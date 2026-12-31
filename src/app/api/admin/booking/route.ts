import { type NextRequest } from 'next/server';

import { dayKey, weekStart } from '@/features/booking/domain/time';
import { privateSuccess, readWrite, requireAccount } from '@/features/booking/http';
import { dateSchema, scheduleSchema } from '@/features/booking/schemas';
import { openSchedule, setAccepting } from '@/features/booking/services/ownerService';
import { getOverview } from '@/features/booking/services/overviewService';
import { withAdmin } from '@/lib/apiUtils';
import { parseSchema } from '@/lib/validation/parse';
import { z } from 'zod';

import { withOwner } from './access';

/** Another admin gets an empty answer that says whose it is not, so the page can explain itself. */
export const GET = withAdmin(async (request: NextRequest, user) => {
	const asked = new URL(request.url).searchParams.get('week');
	const day = asked === null ? dayKey(Date.now()) : parseSchema(dateSchema, asked);
	return privateSuccess(await getOverview(requireAccount(user).id, weekStart(day)));
});

export const POST = withOwner(async (request: NextRequest, user) => {
	await readWrite(request, z.strictObject({}));
	await openSchedule({ id: user.id, email: user.email });
	return privateSuccess({ open: true }, 201);
});

export const PATCH = withOwner(async (request: NextRequest) => {
	const { accepting } = await readWrite(request, scheduleSchema);
	await setAccepting(accepting);
	return privateSuccess({ accepting });
});
