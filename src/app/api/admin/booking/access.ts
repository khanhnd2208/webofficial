import 'server-only';

import { requireAccount } from '@/features/booking/http';
import { assertOwner } from '@/features/booking/services/ownerService';
import { withAdmin, type AuthenticatedHandler } from '@/lib/apiUtils';

/** Admins, and once booking is on only the one whose schedule it is. */
export function withOwner(handler: AuthenticatedHandler) {
	return withAdmin(async (request, user, context) => {
		await assertOwner(requireAccount(user).id);
		return handler(request, user, context);
	});
}
