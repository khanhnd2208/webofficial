import {
	createTeachingClass,
	createTeachingClassSchema,
	listTeachingClasses,
	parseWithAppError,
} from '@/features/teaching';
import { apiSuccess, withAdmin } from '@/lib/apiUtils';
import { assertLecturerAccount } from '@/services/userManagementService';
import type { NextRequest } from 'next/server';

export const GET = withAdmin(async () => apiSuccess(await listTeachingClasses()));

export const POST = withAdmin(async (request: NextRequest) => {
	const input = parseWithAppError(createTeachingClassSchema, await request.json());
	await assertLecturerAccount(input.teacherUserId);
	return apiSuccess(await createTeachingClass(input), 201);
});
