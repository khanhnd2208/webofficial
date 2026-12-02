import {
	caseStudyImportSchema,
	importCaseStudies,
	previewCaseStudyImport,
} from '@/features/active-recall';
import { apiSuccess, withAdmin } from '@/lib/apiUtils';
import { parseSchema } from '@/lib/validation/parse';

/** `?dryRun=1` returns the preview; otherwise creates and updates cases. */
export const POST = withAdmin(async (request, _user, context) => {
	const courseId = String((await context!.params).courseId);
	const body = parseSchema(caseStudyImportSchema, await request.json());
	if (request.nextUrl.searchParams.get('dryRun') === '1') {
		return apiSuccess(await previewCaseStudyImport(courseId, body.text));
	}
	return apiSuccess(await importCaseStudies(courseId, body.text));
});
