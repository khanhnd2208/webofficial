import { getLearnerShelf } from '@/features/learn/shelf';
import { apiSuccess, withAuth } from '@/lib/apiUtils';

/** The signed-in learner's courses for the Học tập spread of the notebook. */
export const GET = withAuth(async (_request, user) => {
	const viewer = { userId: user.id, isAdmin: user.role === 'admin' };
	return apiSuccess(await getLearnerShelf(viewer, user.name));
});
