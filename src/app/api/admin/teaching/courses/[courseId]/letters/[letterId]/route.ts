import {
	deleteRecallLetter,
	recallLetterUpdateSchema,
	setRecallLetterStatus,
	updateRecallLetter,
} from '@/features/active-recall';
import { apiSuccess, withAdmin } from '@/lib/apiUtils';
import { parseSchema } from '@/lib/validation/parse';

async function ids(context?: { params: Promise<Record<string, string | string[]>> }) {
	const params = await context!.params;
	return { courseId: String(params.courseId), letterId: String(params.letterId) };
}

export const PATCH = withAdmin(async (request, _user, context) => {
	const { courseId, letterId } = await ids(context);
	const body = parseSchema(recallLetterUpdateSchema, await request.json());
	if ('title' in body) return apiSuccess(await updateRecallLetter(courseId, letterId, body));
	return apiSuccess(await setRecallLetterStatus(courseId, letterId, body.status));
});

export const DELETE = withAdmin(async (_request, _user, context) => {
	const { courseId, letterId } = await ids(context);
	return apiSuccess(await deleteRecallLetter(courseId, letterId));
});
