import { getGradebook } from '@/features/teaching';
import { apiSuccess } from '@/lib/apiUtils';
import { withClassAccess } from '@/features/teaching/apiAccess';

export const GET = withClassAccess(async (_request, _user, context) =>
	apiSuccess(await getGradebook(String((await context!.params).classId))),
);
