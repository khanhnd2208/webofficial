import { type NextRequest } from 'next/server';

import { limitReads, privateSuccess, requireAccount } from '@/features/booking/http';
import { notifications } from '@/features/booking/services/notifications';
import { withAuth } from '@/lib/apiUtils';

export const GET = withAuth(async (request: NextRequest, user) => {
	await limitReads(request);
	return privateSuccess(await notifications(requireAccount(user).id, user.role === 'admin'));
});
