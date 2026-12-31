import { type NextRequest } from 'next/server';

import { privateSuccess, readWrite } from '@/features/booking/http';
import { windowDeleteSchema, windowUpdateSchema } from '@/features/booking/schemas';
import { removeWindow, updateWindow } from '@/features/booking/services/windowService';

import { withOwner } from '../../access';

export const PATCH = withOwner(async (request: NextRequest, _user, context) => {
	const { id } = await context!.params;
	await updateWindow(id, await readWrite(request, windowUpdateSchema));
	return privateSuccess({ id });
});

export const DELETE = withOwner(async (request: NextRequest, _user, context) => {
	const { id } = await context!.params;
	const { following } = await readWrite(request, windowDeleteSchema);
	await removeWindow(id, following);
	return privateSuccess({ id });
});
