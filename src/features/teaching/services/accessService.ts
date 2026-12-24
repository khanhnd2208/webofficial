import { AppError } from '@/lib/appError';
import { prisma } from '@/lib/prisma';

import { isReadOnlyClass, teacherScope, type TeachingViewer } from '../domain/viewer';
import { notFound } from './classService';

/** `write` also asks that the class still takes changes. */
type AccessOptions = { write?: boolean };

export function classArchived(): never {
	throw new AppError(
		'Lớp đã lưu trữ, chỉ xem được. Cần sửa thì nhờ admin khôi phục lớp.',
		409,
		'CLASS_ARCHIVED',
	);
}

/**
 * A lecturer reaches only the classes an admin assigned to them. Everything else answers
 * "not found", so a guessed id does not reveal that the class exists.
 */
export async function assertClassAccess(
	viewer: TeachingViewer,
	classId: string,
	{ write }: AccessOptions = {},
) {
	const teacherUserId = teacherScope(viewer);
	if (teacherUserId === undefined) return;
	const own = await prisma.teachingClass.findFirst({
		where: { id: classId, teacherUserId },
		select: { status: true },
	});
	if (!own) notFound('lớp');
	if (write && isReadOnlyClass(viewer, own.status)) classArchived();
}

export async function assertSessionAccess(
	viewer: TeachingViewer,
	sessionId: string,
	{ write }: AccessOptions = {},
) {
	const teacherUserId = teacherScope(viewer);
	if (teacherUserId === undefined) return;
	const own = await prisma.teachingSession.findFirst({
		where: { id: sessionId, class: { teacherUserId } },
		select: { class: { select: { status: true } } },
	});
	if (!own) notFound('buổi học');
	if (write && isReadOnlyClass(viewer, own.class.status)) classArchived();
}

export async function assertEnrollmentAccess(
	viewer: TeachingViewer,
	enrollmentId: string,
	{ write }: AccessOptions = {},
) {
	const teacherUserId = teacherScope(viewer);
	if (teacherUserId === undefined) return;
	const own = await prisma.teachingEnrollment.findFirst({
		where: { id: enrollmentId, class: { teacherUserId } },
		select: { class: { select: { status: true } } },
	});
	if (!own) notFound('sinh viên trong lớp');
	if (write && isReadOnlyClass(viewer, own.class.status)) classArchived();
}

/**
 * A course is open to a lecturer who runs at least one of its classes. It holds several classes,
 * so a route that writes checks the class of the student itself (`recordRecallArenaTurn`).
 */
export async function assertCourseAccess(viewer: TeachingViewer, courseId: string) {
	const teacherUserId = teacherScope(viewer);
	if (teacherUserId === undefined) return;
	const own = await prisma.teachingClass.count({ where: { courseId, teacherUserId } });
	if (!own) notFound('môn học');
}
