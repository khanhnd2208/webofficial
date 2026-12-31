import { after, type NextRequest } from 'next/server';

import { limitWrites, privateSuccess, readWrite, requireAccount } from '@/features/booking/http';
import { guestChangeSchema } from '@/features/booking/schemas';
import { changeOwnBooking } from '@/features/booking/services/guestService';
import { deliverDueMailQuietly } from '@/features/booking/services/mailSender';
import { withAuth } from '@/lib/apiUtils';

/** Move, keep the agreed time, or cancel: only ever the caller's own. */
export const PATCH = withAuth(async (request: NextRequest, user, context) => {
	const { id: userId } = requireAccount(user);
	const { id } = await context!.params;
	const input = await readWrite(request, guestChangeSchema);
	await limitWrites(request, user);
	const booking = await changeOwnBooking(userId, id, input);
	after(deliverDueMailQuietly);
	return privateSuccess(booking);
});
