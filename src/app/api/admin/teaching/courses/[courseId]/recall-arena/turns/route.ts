import {
	listRecallArenaDays,
	listRecallArenaTurns,
	parseWithAppError,
	recallArenaTurnSchema,
	recallArenaTurnsQuerySchema,
	recordRecallArenaTurn,
	teacherScope,
	teachingViewer,
} from '@/features/teaching';
import { apiSuccess } from '@/lib/apiUtils';
import type { NextRequest } from 'next/server';
import { withCourseAccess } from '@/features/teaching/apiAccess';

async function courseId(context?: { params: Promise<{ courseId: string }> }) {
	return String((await context!.params).courseId);
}

/** Saved arena calls for one game day, plus the days that have any. */
export const GET = withCourseAccess(async (request: NextRequest, user, context) => {
	const teacherId = teacherScope(teachingViewer(user)!);
	const id = await courseId(context);
	const { date } = parseWithAppError(recallArenaTurnsQuerySchema, {
		date: request.nextUrl.searchParams.get('date') ?? '',
	});
	const [turns, days] = await Promise.all([
		listRecallArenaTurns(id, date, teacherId),
		listRecallArenaDays(id, teacherId),
	]);
	return apiSuccess({ date, turns, days });
});

/** Save a call and apply its grade, if supplied, once per clientId. */
export const POST = withCourseAccess(async (request: NextRequest, user, context) =>
	apiSuccess(
		await recordRecallArenaTurn(
			await courseId(context),
			parseWithAppError(recallArenaTurnSchema, await request.json()),
			user.id,
			teacherScope(teachingViewer(user)!),
		),
	),
);
