import { type NextRequest } from 'next/server';

import { privateSuccess, readWrite } from '@/features/booking/http';
import { windowCreateSchema } from '@/features/booking/schemas';
import { addWindow } from '@/features/booking/services/windowService';

import { withOwner } from '../access';

export const POST = withOwner(async (request: NextRequest) => {
	const input = await readWrite(request, windowCreateSchema);
	await addWindow(input);
	return privateSuccess({ added: input.weeks }, 201);
});
