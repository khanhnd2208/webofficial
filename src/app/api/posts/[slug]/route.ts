import { type NextRequest } from 'next/server';

import { withAdmin, apiSuccess, apiError } from '@/lib/apiUtils';
import { getPostBySlug } from '@/services/postService';

export const GET = withAdmin(async (_request: NextRequest, _user, context) => {
	const { slug } = await context!.params;
	const post = await getPostBySlug(slug);
	if (!post) return apiError('Not found', 404);
	return apiSuccess(post);
});
