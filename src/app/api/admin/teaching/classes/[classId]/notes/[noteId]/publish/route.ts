import { publishClassNote } from '@/features/teaching';
import { apiSuccess } from '@/lib/apiUtils';
import { withClassAccess } from '@/features/teaching/apiAccess';

export const POST = withClassAccess(async (_request, _user, context) => {
	const { classId, noteId } = await context!.params;
	return apiSuccess(await publishClassNote(classId, noteId));
});
