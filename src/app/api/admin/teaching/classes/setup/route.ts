import {
	parseWithAppError,
	setupTeachingClass,
	setupTeachingClassFromRoster,
	teachingClassSetupFromRosterSchema,
	teachingClassSetupSchema,
} from '@/features/teaching';
import { apiSuccess, withAdmin } from '@/lib/apiUtils';
import { assertLecturerAccount } from '@/services/userManagementService';
import type { NextRequest } from 'next/server';

export const POST = withAdmin(async (request: NextRequest) => {
	const body: unknown = await request.json();
	if (body && typeof body === 'object' && 'rows' in body) {
		const input = parseWithAppError(teachingClassSetupFromRosterSchema, body);
		await assertLecturerAccount(input.class.teacherUserId);
		return apiSuccess(await setupTeachingClassFromRoster(input), 201);
	}
	const input = parseWithAppError(teachingClassSetupSchema, body);
	await assertLecturerAccount(input.class.teacherUserId);
	return apiSuccess(await setupTeachingClass(input), 201);
});
