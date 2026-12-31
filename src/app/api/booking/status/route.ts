import { isBookingOpen } from '@/features/booking/services/guestService';
import { apiSuccess, withErrorHandling } from '@/lib/apiUtils';

/** Lets menus and the contact panel show the way to booking only while it is open. */
export const GET = withErrorHandling(async () => {
	const response = apiSuccess({ open: await isBookingOpen() });
	response.headers.set('Cache-Control', 'public, max-age=60');
	return response;
});
