import { NextResponse } from 'next/server';

import { withLecturer, type AuthenticatedHandler, type WrappedHandler } from '@/lib/apiUtils';

import { teachingViewer, withoutPrivateStudentFields, type TeachingViewer } from './domain/viewer';
import {
	assertClassAccess,
	assertCourseAccess,
	assertEnrollmentAccess,
	assertSessionAccess,
} from './services/accessService';

async function withoutPrivateData(response: NextResponse): Promise<NextResponse> {
	if (!response.headers.get('content-type')?.includes('application/json')) return response;
	return NextResponse.json(withoutPrivateStudentFields(await response.json()), {
		status: response.status,
		headers: response.headers,
	});
}

/**
 * Teaching routes a lecturer may call. The wrapper checks that the class, session, enrollment
 * or course in the URL is theirs, that an archived class is only read, and blanks private student
 * fields in what they get back.
 */
function lecturerRoute(
	param: string,
	assertAccess: (viewer: TeachingViewer, id: string, options: { write: boolean }) => Promise<void>,
) {
	return (handler: AuthenticatedHandler): WrappedHandler =>
		withLecturer(async (request, user, context) => {
			const viewer = teachingViewer(user);
			if (!viewer) return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
			await assertAccess(viewer, String((await context!.params)[param]), {
				write: request.method !== 'GET',
			});
			const response = await handler(request, user, context);
			return viewer.isAdmin ? response : withoutPrivateData(response);
		});
}

export const withClassAccess = lecturerRoute('classId', assertClassAccess);
export const withSessionAccess = lecturerRoute('sessionId', assertSessionAccess);
export const withEnrollmentAccess = lecturerRoute('enrollmentId', assertEnrollmentAccess);
export const withCourseAccess = lecturerRoute('courseId', assertCourseAccess);
