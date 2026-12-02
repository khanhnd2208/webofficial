import {
	caseStudyUpdateSchema,
	deleteCaseStudy,
	updateCaseStudySource,
	updateCaseStudyStatus,
} from '@/features/active-recall';
import { apiSuccess, withAdmin } from '@/lib/apiUtils';
import { parseSchema } from '@/lib/validation/parse';

async function ids(context?: { params: Promise<Record<string, string | string[]>> }) {
	const params = await context!.params;
	return { courseId: String(params.courseId), caseId: String(params.caseId) };
}

export const PATCH = withAdmin(async (request, _user, context) => {
	const { courseId, caseId } = await ids(context);
	const body = parseSchema(caseStudyUpdateSchema, await request.json());
	if ('source' in body)
		return apiSuccess(await updateCaseStudySource(courseId, caseId, body.source));
	return apiSuccess(await updateCaseStudyStatus(courseId, caseId, body.status));
});

export const DELETE = withAdmin(async (_request, _user, context) => {
	const { courseId, caseId } = await ids(context);
	return apiSuccess(await deleteCaseStudy(courseId, caseId));
});
