import {
	lecturerUpdateEnrollmentSchema,
	parseWithAppError,
	updateEnrollment,
	updateEnrollmentSchema,
	withdrawEnrollment,
} from '@/features/teaching';
import { apiSuccess, withAdmin } from '@/lib/apiUtils';
import type { NextRequest } from 'next/server';
import { withEnrollmentAccess } from '@/features/teaching/apiAccess';

async function enrollmentId(context?: { params: Promise<{ enrollmentId: string }> }) {
	return String((await context!.params).enrollmentId);
}

export const PATCH = withEnrollmentAccess(async (request: NextRequest, user, context) =>
	apiSuccess(
		await updateEnrollment(
			await enrollmentId(context),
			parseWithAppError(
				user.role === 'admin' ? updateEnrollmentSchema : lecturerUpdateEnrollmentSchema,
				await request.json(),
			),
		),
	),
);

export const DELETE = withAdmin(async (_request, _user, context) =>
	apiSuccess(await withdrawEnrollment(await enrollmentId(context))),
);
