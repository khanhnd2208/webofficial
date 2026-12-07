import {
	createRecallLetter,
	getAdminRecallLetterBoard,
	recallLetterInputSchema,
} from '@/features/active-recall';
import { apiSuccess, withAdmin } from '@/lib/apiUtils';
import { parseSchema } from '@/lib/validation/parse';

async function courseIdOf(context?: { params: Promise<Record<string, string | string[]>> }) {
	return String((await context!.params).courseId);
}

export const GET = withAdmin(async (_request, _user, context) =>
	apiSuccess(await getAdminRecallLetterBoard(await courseIdOf(context))),
);

export const POST = withAdmin(async (request, _user, context) => {
	const body = parseSchema(recallLetterInputSchema, await request.json());
	return apiSuccess(await createRecallLetter(await courseIdOf(context), body), 201);
});
