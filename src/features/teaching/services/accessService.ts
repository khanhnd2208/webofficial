import { prisma } from '@/lib/prisma';

import { teacherScope, type TeachingViewer } from '../domain/viewer';
import { notFound } from './classService';

/**
 * A lecturer reaches only the classes an admin assigned to them. Everything else answers
 * "not found", so a guessed id does not reveal that the class exists.
 */
export async function assertClassAccess(viewer: TeachingViewer, classId: string) {
	const teacherUserId = teacherScope(viewer);
	if (teacherUserId === undefined) return;
	const own = await prisma.teachingClass.count({ where: { id: classId, teacherUserId } });
	if (!own) notFound('Class');
}

export async function assertSessionAccess(viewer: TeachingViewer, sessionId: string) {
	const teacherUserId = teacherScope(viewer);
	if (teacherUserId === undefined) return;
	const own = await prisma.teachingSession.count({
		where: { id: sessionId, class: { teacherUserId } },
	});
	if (!own) notFound('Session');
}

export async function assertEnrollmentAccess(viewer: TeachingViewer, enrollmentId: string) {
	const teacherUserId = teacherScope(viewer);
	if (teacherUserId === undefined) return;
	const own = await prisma.teachingEnrollment.count({
		where: { id: enrollmentId, class: { teacherUserId } },
	});
	if (!own) notFound('Enrollment');
}

/** A course is open to a lecturer who runs at least one of its classes. */
export async function assertCourseAccess(viewer: TeachingViewer, courseId: string) {
	const teacherUserId = teacherScope(viewer);
	if (teacherUserId === undefined) return;
	const own = await prisma.teachingClass.count({ where: { courseId, teacherUserId } });
	if (!own) notFound('Course');
}
