import 'server-only';

import { getAvailability, getGuestBookings } from '@/features/booking/services/guestService';
import { auth } from '@/lib/auth';
import { describeUnexpectedError } from '@/lib/errorLog';

/** What both booking pages open with. A calendar that cannot be read shows a way to try again. */
export async function loadDesk() {
	const session = await auth();
	const user = session?.user?.id && session.user.email ? session.user : null;
	try {
		const [initialAvailability, initialBookings] = await Promise.all([
			getAvailability(),
			user ? getGuestBookings(user.id) : null,
		]);
		return {
			account: user?.email ?? null,
			serverNow: initialAvailability.now,
			initialAvailability,
			initialBookings,
		};
	} catch (error) {
		console.error('[booking-page]', describeUnexpectedError(error));
		return {
			account: user?.email ?? null,
			serverNow: new Date().toISOString(),
			initialAvailability: null,
			initialBookings: null,
		};
	}
}
