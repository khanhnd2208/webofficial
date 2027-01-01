import { type NextRequest } from 'next/server';

import { privateSuccess, readWrite } from '@/features/booking/http';
import { ownerDecisionSchema } from '@/features/booking/schemas';
import { decideBooking } from '@/features/booking/services/ownerService';

import { withOwner } from '../../access';

export const PATCH = withOwner(async (request: NextRequest, user, context) => {
	const { id } = await context!.params;
	const result = await decideBooking(user.id, id, await readWrite(request, ownerDecisionSchema));
	return privateSuccess(result);
});
