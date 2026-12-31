import { after, type NextRequest } from 'next/server';
import { z } from 'zod';

import { privateSuccess, readWrite } from '@/features/booking/http';
import { deliverDueMailQuietly } from '@/features/booking/services/mailSender';
import { retryMail } from '@/features/booking/services/ownerService';

import { withOwner } from '../../../access';

export const POST = withOwner(async (request: NextRequest, _user, context) => {
	const { id } = await context!.params;
	await readWrite(request, z.strictObject({}));
	await retryMail(id);
	after(deliverDueMailQuietly);
	return privateSuccess({ id });
});
