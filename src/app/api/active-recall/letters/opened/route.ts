import type { RecallRouteHandler } from '@/features/active-recall/analytics/request';
import { recallRequest } from '@/features/active-recall/analytics/request';
import {
	recallLetterOpenSchema,
	recordRecallLetterOpens,
} from '@/features/active-recall/letters/opens';
import { apiSuccess, withErrorHandling } from '@/lib/apiUtils';

/** A learner's browser reports the first time it opened lecturer letters. */
export const POST: RecallRouteHandler = withErrorHandling(async (request) => {
	const actor = await recallRequest(request, recallLetterOpenSchema, true);
	const response = apiSuccess(
		actor.excluded
			? { excluded: true }
			: await recordRecallLetterOpens(actor.visitorId, actor.input),
	);
	response.headers.set('Cache-Control', 'no-store');
	return response;
});
