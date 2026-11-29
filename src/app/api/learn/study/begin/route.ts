import { beginLearnStudy, beginLearnStudySchema } from '@/features/learn';
import { apiSuccess, withAuth } from '@/lib/apiUtils';
import { parseSchema } from '@/lib/validation/parse';

export const POST = withAuth(async (request, user) => {
	const body = parseSchema(beginLearnStudySchema, await request.json());
	if (user.role === 'admin') {
		return apiSuccess({
			sessionId: body.sessionId,
			leaseGranted: false,
			lastSequence: -1,
			excluded: true,
		});
	}
	return apiSuccess(await beginLearnStudy({ ...body, userId: user.id }));
});
