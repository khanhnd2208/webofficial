import {
	listClassRecallAssignments,
	parseWithAppError,
	updateClassRecallAssignments,
	updateTeachingClassRecallSchema,
} from '@/features/teaching';
import { apiSuccess } from '@/lib/apiUtils';
import type { NextRequest } from 'next/server';
import { withClassAccess } from '@/features/teaching/apiAccess';

async function classId(context?: { params: Promise<{ classId: string }> }) {
	return String((await context!.params).classId);
}

export const GET = withClassAccess(async (_request, _user, context) =>
	apiSuccess(await listClassRecallAssignments(await classId(context))),
);

export const PUT = withClassAccess(async (request: NextRequest, _user, context) =>
	apiSuccess(
		await updateClassRecallAssignments(
			await classId(context),
			parseWithAppError(updateTeachingClassRecallSchema, await request.json()),
		),
	),
);
