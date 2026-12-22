import {
	deleteClassNote,
	parseWithAppError,
	updateClassNote,
	updateTeachingClassNoteSchema,
} from '@/features/teaching';
import { apiSuccess } from '@/lib/apiUtils';
import type { NextRequest } from 'next/server';
import { withClassAccess } from '@/features/teaching/apiAccess';

async function params(context?: { params: Promise<{ classId: string; noteId: string }> }) {
	return await context!.params;
}

export const PATCH = withClassAccess(async (request: NextRequest, _user, context) => {
	const { classId, noteId } = await params(context);
	return apiSuccess(
		await updateClassNote(
			classId,
			noteId,
			parseWithAppError(updateTeachingClassNoteSchema, await request.json()),
		),
	);
});

export const DELETE = withClassAccess(async (_request, _user, context) => {
	const { classId, noteId } = await params(context);
	return apiSuccess(await deleteClassNote(classId, noteId));
});
