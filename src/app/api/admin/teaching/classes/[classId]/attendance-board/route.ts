import { getAttendanceBoardConfig } from '@/features/teaching';
import { apiSuccess } from '@/lib/apiUtils';
import { withClassAccess } from '@/features/teaching/apiAccess';

async function classId(context?: { params: Promise<{ classId: string }> }) {
	return String((await context!.params).classId);
}

export const GET = withClassAccess(async (_request, _user, context) =>
	apiSuccess(await getAttendanceBoardConfig(await classId(context))),
);
