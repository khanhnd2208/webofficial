import type { NextRequest } from 'next/server';

import {
	parseWithAppError,
	shareTeachingClass,
	shareTeachingClassSchema,
} from '@/features/teaching';
import { apiSuccess } from '@/lib/apiUtils';
import { withClassAccess } from '@/features/teaching/apiAccess';

export const PATCH = withClassAccess(async (request: NextRequest, _user, context) =>
	apiSuccess(
		await shareTeachingClass(
			String((await context!.params).classId),
			parseWithAppError(shareTeachingClassSchema, await request.json()),
		),
	),
);
