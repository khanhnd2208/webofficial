import {
	caseStudySettingsSchema,
	getAdminCaseStudyBoard,
	setCaseStudyEnabled,
} from '@/features/active-recall';
import { apiSuccess, withAdmin } from '@/lib/apiUtils';
import { parseSchema } from '@/lib/validation/parse';

async function courseIdOf(context?: { params: Promise<Record<string, string | string[]>> }) {
	return String((await context!.params).courseId);
}

export const GET = withAdmin(async (_request, _user, context) =>
	apiSuccess(await getAdminCaseStudyBoard(await courseIdOf(context))),
);

export const PATCH = withAdmin(async (request, _user, context) => {
	const body = parseSchema(caseStudySettingsSchema, await request.json());
	return apiSuccess(await setCaseStudyEnabled(await courseIdOf(context), body.enabled));
});
