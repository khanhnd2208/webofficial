import { type NextRequest } from 'next/server';

import { limitReads, privateSuccess, requireAccount } from '@/features/booking/http';
import { getGuestBookings } from '@/features/booking/services/guestService';
import { withAuth } from '@/lib/apiUtils';

export const GET = withAuth(async (request: NextRequest, user) => {
	await limitReads(request);
	return privateSuccess(await getGuestBookings(requireAccount(user).id));
});
