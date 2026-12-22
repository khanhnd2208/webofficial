import { notFound } from 'next/navigation';

import { teachingViewer, type TeachingViewer } from '@/features/teaching/domain/viewer';
import { AppError } from '@/lib/appError';
import { auth } from '@/lib/auth';

/**
 * Every teaching page must call one of these before it reads data; `pageGuards.unit.test.ts`
 * checks that. Null means the layout already answered: return null.
 */
export async function getTeachingViewer(): Promise<TeachingViewer | null> {
	const session = await auth();
	return session?.user ? teachingViewer(session.user) : null;
}

/** For admin-only pages. A lecturer gets "not found". */
export async function getTeachingAdmin(): Promise<TeachingViewer | null> {
	const viewer = await getTeachingViewer();
	if (viewer && !viewer.isAdmin) notFound();
	return viewer;
}

/** Shows the 404 page when a class or course does not exist or is not this lecturer's. */
export async function orNotFound<T>(work: Promise<T>): Promise<T> {
	try {
		return await work;
	} catch (error) {
		if (error instanceof AppError && error.status === 404) notFound();
		throw error;
	}
}
