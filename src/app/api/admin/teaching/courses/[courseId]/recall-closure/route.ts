import {
	getAdminRecallClosure,
	recallClosureScheduleSchema,
	setRecallClosure,
} from '@/features/active-recall';
import { apiSuccess, withAdmin } from '@/lib/apiUtils';
import { parseSchema } from '@/lib/validation/parse';

async function courseIdOf(context?: { params: Promise<Record<string, string | string[]>> }) {
	return String((await context!.params).courseId);
}

export const GET = withAdmin(async (_request, _user, context) =>
	apiSuccess(await getAdminRecallClosure(await courseIdOf(context))),
);

export const PUT = withAdmin(async (request, _user, context) => {
	const body = parseSchema(recallClosureScheduleSchema, await request.json());
	return apiSuccess(await setRecallClosure(await courseIdOf(context), body));
});
