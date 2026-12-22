import {
	deleteTeachingClass,
	getTeachingClass,
	parseWithAppError,
	updateTeachingClass,
	updateTeachingClassSchema,
} from '@/features/teaching';
import { apiSuccess, withAdmin } from '@/lib/apiUtils';
import type { NextRequest } from 'next/server';
import { AppError } from '@/lib/appError';
import { isLecturer } from '@/services/userManagementService';
import { withClassAccess } from '@/features/teaching/apiAccess';

async function classId(context?: { params: Promise<{ classId: string }> }) {
	return String((await context!.params).classId);
}

export const GET = withClassAccess(async (_request, _user, context) =>
	apiSuccess(await getTeachingClass(await classId(context))),
);

export const PATCH = withAdmin(async (request: NextRequest, _user, context) => {
	const input = parseWithAppError(updateTeachingClassSchema, await request.json());
	if (input.teacherUserId && !(await isLecturer(input.teacherUserId))) {
		throw new AppError('Tài khoản này chưa có quyền giáo viên', 422, 'VALIDATION');
	}
	return apiSuccess(await updateTeachingClass(await classId(context), input));
});

export const DELETE = withAdmin(async (_request, _user, context) =>
	apiSuccess(await deleteTeachingClass(await classId(context))),
);
