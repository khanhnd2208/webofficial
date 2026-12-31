import { after, type NextRequest } from 'next/server';

import { limitWrites, privateSuccess, readWrite, requireAccount } from '@/features/booking/http';
import { requestSchema } from '@/features/booking/schemas';
import { requestBooking } from '@/features/booking/services/guestService';
import { deliverDueMailQuietly } from '@/features/booking/services/mailSender';
import { withAuth } from '@/lib/apiUtils';

export const POST = withAuth(async (request: NextRequest, user) => {
	const { id, email, name } = requireAccount(user);
	const input = await readWrite(request, requestSchema);
	await limitWrites(request, user);
	const { booking, created } = await requestBooking({ id, email, name }, input);
	after(deliverDueMailQuietly);
	return privateSuccess(booking, created ? 201 : 200);
});
