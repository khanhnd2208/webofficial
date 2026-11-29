import { heartbeatLearnStudy, heartbeatLearnStudySchema } from '@/features/learn';
import { apiSuccess, withAuth } from '@/lib/apiUtils';
import { parseSchema } from '@/lib/validation/parse';

export const POST = withAuth(async (request, user) => {
	const body = parseSchema(heartbeatLearnStudySchema, await request.json());
	if (user.role === 'admin') {
		return apiSuccess({ accepted: false, duplicate: false, seconds: 0, excluded: true });
	}
	return apiSuccess(await heartbeatLearnStudy({ ...body, userId: user.id }));
});
