import { withAdmin, apiSuccess } from '@/lib/apiUtils';
import { getAllTags } from '@/services/postService';

export const GET = withAdmin(async () => {
	const tags = await getAllTags();
	return apiSuccess(tags);
});
