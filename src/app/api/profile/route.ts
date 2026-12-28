import { type NextRequest } from 'next/server';
import { z } from 'zod';

import { withAuth, apiSuccess } from '@/lib/apiUtils';
import { parseSchema } from '@/lib/validation/parse';
import { getMyProfile, updateMyProfile } from '@/services/userProfileService';

/** Shapes only: the service trims, caps lengths and checks the date itself. */
const profileSchema = z.object({
	dateOfBirth: z.string().nullish(),
	university: z.string().optional(),
	major: z.string().optional(),
	bio: z.string().optional(),
});

export const GET = withAuth(async (request: NextRequest, user) => {
	const profile = await getMyProfile({
		userId: user.id,
		email: user.email,
		name: user.name,
		image: user.image,
	});

	return apiSuccess(profile);
});

export const PATCH = withAuth(async (request: NextRequest, user) => {
	const body = parseSchema(profileSchema, await request.json());

	const profile = await updateMyProfile(
		{
			userId: user.id,
			email: user.email,
			name: user.name,
			image: user.image,
		},
		{
			dateOfBirth: body.dateOfBirth,
			university: body.university,
			major: body.major,
			bio: body.bio,
		},
	);

	return apiSuccess(profile);
});
