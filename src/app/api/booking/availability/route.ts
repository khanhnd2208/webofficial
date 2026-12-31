import { type NextRequest } from 'next/server';

import { limitReads, privateSuccess } from '@/features/booking/http';
import { getAvailability } from '@/features/booking/services/guestService';
import { getApiUser } from '@/lib/apiAuth';
import { withErrorHandling } from '@/lib/apiUtils';

/** Free half-hours only: nothing says why the rest is taken, or by whom. */
export const GET = withErrorHandling(async (request: NextRequest) => {
	await limitReads(request);
	const moving = new URL(request.url).searchParams.get('moving') === '1';
	const user = moving ? await getApiUser(request) : null;
	return privateSuccess(await getAvailability({ movingUserId: user?.id || undefined }));
});
