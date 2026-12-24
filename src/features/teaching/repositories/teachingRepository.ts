import { groupTransaction, removeEnrollmentGroup } from '../domain/groupTransactions';
import type { Prisma } from '@prisma/client';

import { AppError } from '@/lib/appError';
import { prisma } from '@/lib/prisma';
import { classIdentityMatches } from '../domain/adminLifecycle';
import { decryptClassEnrollments, decryptStudentRecord } from '../domain/studentPiiCrypto';

export const DEFAULT_TUTORIAL_CODE = 'T01';
export const DEFAULT_TUTORIAL_NAME = 'Tutorial 1';

const classInclude = {
	tutorials: { orderBy: [{ displayOrder: 'asc' as const }, { code: 'asc' as const }] },
	_count: {
		select: { enrollments: true, sessions: true, tutorials: true, notes: true, publicLinks: true },
	},
	groupBoards: {
		select: { groupCount: true, _count: { select: { assignments: true } } },
	},
} satisfies Prisma.TeachingClassInclude;

export async function listClasses(teacherUserId?: string) {
	return prisma.teachingClass.findMany({
		where: { teacherUserId },
		orderBy: [{ updatedAt: 'desc' }],
		include: {
			...classInclude,
			sessions: {
				select: {
					id: true,
					tutorialClassId: true,
					weekNumber: true,
					heldOn: true,
					topic: true,
					method: true,
					attendanceTakenAt: true,
					attendanceOpen: true,
					participationTakenAt: true,
					participationOpen: true,
					isCancelled: true,
				},
			},
			enrollments: {
				where: { status: 'ACTIVE' },
				select: {
					id: true,
					tutorialClassId: true,
					enrolledFromWeek: true,
					giftCount: true,
					attendance: {
						select: {
							status: true,
							sessionId: true,
						},
					},
					participation: {
						select: {
							points: true,
							sessionId: true,
						},
					},
				},
			},
		},
	});
}

export async function getClass(id: string) {
	return prisma.teachingClass.findUnique({
		where: { id },
		include: classInclude,
	});
}

export function getPublicPageConfig(id: string) {
	return prisma.teachingClass.findUnique({
		where: { id },
		include: {
			publicLinks: { orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] },
		},
	});
}

export function listClassNotes(classId: string) {
	return prisma.teachingClassNote.findMany({
		where: { classId },
		orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
	});
}

export function getClassNote(id: string) {
	return prisma.teachingClassNote.findUnique({ where: { id } });
}

export function createClassNote(data: Prisma.TeachingClassNoteUncheckedCreateInput) {
	return prisma.teachingClassNote.create({ data });
}

export function updateClassNote(id: string, data: Prisma.TeachingClassNoteUncheckedUpdateInput) {
	return prisma.teachingClassNote.update({ where: { id }, data });
}

export function deleteClassNote(id: string) {
	return prisma.teachingClassNote.delete({ where: { id } });
}

export function reorderClassNotes(classId: string, ids: string[]) {
	return prisma.$transaction(
		ids.map((id, displayOrder) =>
			prisma.teachingClassNote.update({
				where: { id },
				data: { displayOrder },
			}),
		),
	);
}

export function updatePublicPageConfig(
	id: string,
	data: {
		publicSlug: string;
		publicTitle: string;
		publicSummary: string;
		publicDescription: string;
		publicAnnouncement: string;
		links: Array<{ label: string; url: string; description: string }>;
	},
) {
	return prisma.$transaction(async (transaction) => {
		await transaction.teachingClass.update({
			where: { id },
			data: {
				publicSlug: data.publicSlug,
				publicTitle: data.publicTitle,
				publicSummary: data.publicSummary,
				publicDescription: data.publicDescription,
				publicAnnouncement: data.publicAnnouncement,
			},
		});
		await transaction.teachingClassPublicLink.deleteMany({ where: { classId: id } });
		if (data.links.length) {
			await transaction.teachingClassPublicLink.createMany({
				data: data.links.map((link, displayOrder) => ({
					classId: id,
					label: link.label,
					url: link.url,
					description: link.description,
					displayOrder,
				})),
			});
		}
		return transaction.teachingClass.findUniqueOrThrow({
			where: { id },
			include: {
				publicLinks: { orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] },
			},
		});
	});
}

export async function getGradebookClass(
	id: string,
	client: Pick<Prisma.TransactionClient, 'teachingClass'> = prisma,
) {
	return decryptClassEnrollments(
		await client.teachingClass.findUnique({
			where: { id },
			include: {
				tutorials: { orderBy: [{ displayOrder: 'asc' }, { code: 'asc' }] },
				sessions: { orderBy: [{ weekNumber: 'asc' }] },
				enrollments: {
					where: { status: { not: 'WITHDRAWN' } },
					orderBy: [{ orderNo: 'asc' }, { createdAt: 'asc' }],
					include: {
						student: true,
						attendance: true,
						participation: true,
					},
				},
			},
		}),
	);
}

export async function getRosterClass(id: string) {
	return decryptClassEnrollments(
		await prisma.teachingClass.findUnique({
			where: { id },
			include: {
				tutorials: { orderBy: [{ displayOrder: 'asc' }, { code: 'asc' }] },
				enrollments: {
					orderBy: [{ orderNo: 'asc' }, { createdAt: 'asc' }],
					include: { student: true },
				},
			},
		}),
	);
}

export function createClassRecord(data: Prisma.TeachingClassCreateInput) {
	return prisma.teachingClass.create({ data, include: classInclude });
}

export function updateClassRecord(id: string, data: Prisma.TeachingClassUpdateInput) {
	return prisma.teachingClass.update({ where: { id }, data, include: classInclude });
}

export function deleteClassRecord(id: string) {
	return prisma.teachingClass.delete({ where: { id } });
}

export async function findClassByIdentity(input: {
	courseId: string;
	classCode: string;
	term: string;
}) {
	const rows = await prisma.teachingClass.findMany({
		where: { courseId: input.courseId },
		select: { id: true, classCode: true, groupNo: true, term: true },
	});
	const match = rows.find((row) => classIdentityMatches(row, input));
	return match ? { id: match.id } : null;
}

export function getClassLifecycleSnapshot(id: string) {
	return prisma.teachingClass.findUnique({
		where: { id },
		select: {
			id: true,
			courseCode: true,
			courseName: true,
			groupNo: true,
			term: true,
			publicTitle: true,
			publicSummary: true,
			publicDescription: true,
			publicAnnouncement: true,
			classRules: true,
			attendanceVisible: true,
			_count: {
				select: { enrollments: true, notes: true, publicLinks: true },
			},
			sessions: {
				select: {
					heldOn: true,
					topic: true,
					method: true,
					isCancelled: true,
					attendanceTakenAt: true,
					participationTakenAt: true,
					_count: { select: { attendance: true, participation: true } },
				},
			},
			groupBoards: {
				select: { groupCount: true, _count: { select: { assignments: true } } },
			},
		},
	});
}

export function listDistinctTerms() {
	return prisma.teachingClass.findMany({
		select: { term: true },
		distinct: ['term'],
		orderBy: { term: 'asc' },
	});
}

export function createTutorial(data: Prisma.TeachingTutorialClassUncheckedCreateInput) {
	return prisma.teachingTutorialClass.create({ data });
}

export function updateTutorial(id: string, data: Prisma.TeachingTutorialClassUncheckedUpdateInput) {
	return prisma.teachingTutorialClass.update({ where: { id }, data });
}

export function deleteTutorial(id: string) {
	return prisma.teachingTutorialClass.delete({ where: { id } });
}

export function getTutorial(id: string) {
	return prisma.teachingTutorialClass.findUnique({ where: { id } });
}

export function listTutorials(classId: string) {
	return prisma.teachingTutorialClass.findMany({
		where: { classId },
		orderBy: [{ displayOrder: 'asc' }, { code: 'asc' }],
		include: { _count: { select: { enrollments: true } } },
	});
}

export function createSessions(rows: Prisma.TeachingSessionCreateManyInput[]) {
	return prisma.teachingSession.createMany({ data: rows, skipDuplicates: true });
}

export function listSessionsForTutorial(tutorialClassId: string) {
	return prisma.teachingSession.findMany({
		where: { tutorialClassId },
		orderBy: { weekNumber: 'asc' },
	});
}

export function getEnrollmentsByIds(ids: string[]) {
	if (ids.length === 0) return Promise.resolve([]);
	return prisma.teachingEnrollment.findMany({
		where: { id: { in: ids } },
	});
}

export async function getAttendanceBoardBySlug(slug: string) {
	return decryptClassEnrollments(
		await prisma.teachingClass.findFirst({
			where: { publicSlug: slug, attendanceVisible: true, status: 'ACTIVE' },
			include: {
				publicLinks: { orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] },
				tutorials: { orderBy: [{ displayOrder: 'asc' }, { code: 'asc' }] },
				sessions: { orderBy: [{ weekNumber: 'asc' }] },
				enrollments: {
					where: { status: { not: 'WITHDRAWN' } },
					orderBy: [{ orderNo: 'asc' }, { createdAt: 'asc' }],
					include: {
						student: true,
						attendance: true,
						participation: true,
					},
				},
				notes: {
					where: { publishedAt: { not: null }, publishedHtml: { not: null } },
					orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }],
				},
			},
		}),
	);
}

export async function getClassIdBySlug(
	slug: string,
	teacherUserId?: string,
): Promise<string | null> {
	const row = await prisma.teachingClass.findFirst({
		where: { publicSlug: slug, teacherUserId },
		select: { id: true },
	});
	return row?.id ?? null;
}

export function updateShareState(
	id: string,
	data: {
		publicSlug: string | null;
		publicTitle: string;
		publicSummary: string;
		scoresVisible: boolean;
		attendanceVisible: boolean;
		classRules?: string;
	},
) {
	return prisma.$transaction(async (transaction) => {
		await transaction.teachingClass.update({
			where: { id },
			data: {
				publicSlug: data.publicSlug,
				publicTitle: data.publicTitle,
				publicSummary: data.publicSummary,
				attendanceVisible: data.attendanceVisible,
				scoresVisible: data.scoresVisible,
				classRules: data.classRules,
			},
		});
		return transaction.teachingClass.findUniqueOrThrow({
			where: { id },
			include: { publicLinks: { orderBy: [{ displayOrder: 'asc' }, { createdAt: 'asc' }] } },
		});
	});
}

export function countActiveClasses() {
	return prisma.teachingClass.count({ where: { status: 'ACTIVE' } });
}

export function listActiveClassSwitchRows(teacherUserId?: string) {
	return prisma.teachingClass.findMany({
		where: { status: 'ACTIVE', course: { status: 'ACTIVE' }, teacherUserId },
		orderBy: [{ updatedAt: 'desc' }],
		select: {
			id: true,
			courseId: true,
			courseCode: true,
			courseName: true,
			classCode: true,
			groupNo: true,
			term: true,
			updatedAt: true,
		},
	});
}

export function getSession(id: string) {
	return prisma.teachingSession.findUnique({
		where: { id },
		include: { class: true, tutorialClass: true },
	});
}

export function updateSession(id: string, data: Prisma.TeachingSessionUncheckedUpdateInput) {
	return prisma.teachingSession.update({ where: { id }, data });
}

export {
	backfillStudentMissingFields,
	findStudentsByNormalizedCodes,
	getStudentByCode,
	upsertStudent,
} from './studentRepository';

export async function getEnrollment(id: string) {
	const row = await prisma.teachingEnrollment.findUnique({
		where: { id },
		include: { student: true, class: true },
	});
	return row ? { ...row, student: decryptStudentRecord(row.student) } : null;
}

export function getEnrollmentByClassAndStudent(classId: string, studentId: string) {
	return prisma.teachingEnrollment.findUnique({
		where: { classId_studentId: { classId, studentId } },
	});
}

export function upsertEnrollment(data: {
	classId: string;
	studentId: string;
	tutorialClassId: string | null;
	orderNo: number;
	enrolledFromWeek?: number;
}) {
	return groupTransaction(async (tx) => {
		const existing = await tx.teachingEnrollment.findUnique({
			where: { classId_studentId: { classId: data.classId, studentId: data.studentId } },
		});
		if (existing && existing.tutorialClassId !== data.tutorialClassId)
			await removeEnrollmentGroup(tx, existing.id);
		return tx.teachingEnrollment.upsert({
			where: { classId_studentId: { classId: data.classId, studentId: data.studentId } },
			create: {
				classId: data.classId,
				studentId: data.studentId,
				tutorialClassId: data.tutorialClassId,
				orderNo: data.orderNo,
				status: 'ACTIVE',
				enrolledFromWeek: data.enrolledFromWeek ?? 1,
			},
			update: {
				tutorialClassId: data.tutorialClassId,
				orderNo: data.orderNo,
				status: 'ACTIVE',
				...(data.enrolledFromWeek != null ? { enrolledFromWeek: data.enrolledFromWeek } : {}),
			},
		});
	});
}

export async function updateEnrollment(
	id: string,
	data: Prisma.TeachingEnrollmentUncheckedUpdateInput,
) {
	const updated = await groupTransaction(async (tx) => {
		const existing = await tx.teachingEnrollment.findUniqueOrThrow({ where: { id } });
		if (
			(data.tutorialClassId !== undefined && data.tutorialClassId !== existing.tutorialClassId) ||
			data.status === 'WITHDRAWN'
		) {
			await removeEnrollmentGroup(tx, id);
		}
		return tx.teachingEnrollment.update({ where: { id }, data, include: { student: true } });
	});
	return { ...updated, student: decryptStudentRecord(updated.student) };
}

export function countActiveEnrollments(classId: string) {
	return prisma.teachingEnrollment.count({ where: { classId, status: 'ACTIVE' } });
}

export async function nextEnrollmentOrderNo(classId: string) {
	const result = await prisma.teachingEnrollment.aggregate({
		where: { classId },
		_max: { orderNo: true },
	});
	return (result._max.orderNo ?? 0) + 1;
}

export async function upsertAttendanceMarks(
	sessionId: string,
	marks: Array<{
		enrollmentId: string;
		status: Prisma.TeachingAttendanceCreateInput['status'];
		note: string;
		recordedById: string | null;
	}>,
) {
	await prisma.$transaction(async (transaction) => {
		const session = await transaction.teachingSession.findUnique({
			where: { id: sessionId },
			select: { attendanceOpen: true, isCancelled: true },
		});
		if (!session) throw new AppError('Không tìm thấy buổi học', 404, 'NOT_FOUND');
		if (session.isCancelled)
			throw new AppError('Buổi học đã hủy nên không điểm danh được', 422, 'VALIDATION');
		if (!session.attendanceOpen)
			throw new AppError('Hãy mở điểm danh tuần này trước khi lưu', 409, 'CONFLICT');
		for (const mark of marks) {
			await transaction.teachingAttendance.upsert({
				where: { sessionId_enrollmentId: { sessionId, enrollmentId: mark.enrollmentId } },
				create: {
					sessionId,
					enrollmentId: mark.enrollmentId,
					status: mark.status,
					note: mark.note,
					recordedById: mark.recordedById,
					recordedAt: new Date(),
				},
				update: {
					status: mark.status,
					note: mark.note,
					recordedById: mark.recordedById,
					recordedAt: new Date(),
				},
			});
		}
	});
}

/**
 * Opening a week writes no marks: a student without one is still to be checked, which is what the
 * "mark the rest present" action works on. Finalizing turns every blank into an unexcused absence.
 */
async function writeAttendanceSession(
	sessionId: string,
	userId: string | null,
	heldOn: string | null | undefined,
	mode: 'open' | 'finalize',
) {
	return prisma.$transaction(async (transaction) => {
		const session = await transaction.teachingSession.findUnique({
			where: { id: sessionId },
			include: { class: true },
		});
		if (!session) return null;

		if (mode === 'finalize') {
			const blanks = await transaction.teachingEnrollment.findMany({
				where: {
					classId: session.classId,
					tutorialClassId: session.tutorialClassId,
					status: 'ACTIVE',
					enrolledFromWeek: { lte: session.weekNumber },
					attendance: { none: { sessionId } },
				},
				select: { id: true },
			});
			if (blanks.length > 0) {
				await transaction.teachingAttendance.createMany({
					data: blanks.map((enrollment) => ({
						sessionId,
						enrollmentId: enrollment.id,
						status: 'ABSENT_UNEXCUSED' as const,
						note: '',
						recordedById: userId,
					})),
					skipDuplicates: true,
				});
			}
		}

		return transaction.teachingSession.update({
			where: { id: sessionId },
			data: {
				heldOn:
					heldOn === undefined ? undefined : heldOn ? new Date(`${heldOn}T00:00:00.000Z`) : null,
				attendanceTakenAt:
					mode === 'finalize' ? (session.attendanceTakenAt ?? new Date()) : undefined,
				attendanceTakenById: userId ?? session.attendanceTakenById,
				attendanceOpen: mode === 'open',
			},
		});
	});
}

export async function startAttendanceSession(
	sessionId: string,
	userId: string | null,
	heldOn?: string | null,
) {
	return writeAttendanceSession(sessionId, userId, heldOn, 'open');
}

export function parkAttendanceSession(sessionId: string) {
	return prisma.teachingSession.update({
		where: { id: sessionId },
		data: {
			attendanceOpen: false,
			attendanceTakenAt: null,
		},
	});
}

export function lockAttendanceSession(sessionId: string) {
	return parkAttendanceSession(sessionId);
}

export async function finalizeAttendanceSession(
	sessionId: string,
	userId: string | null,
	heldOn?: string | null,
) {
	return writeAttendanceSession(sessionId, userId, heldOn, 'finalize');
}

export async function setParticipationSessionLifecycle(
	sessionId: string,
	action: 'open' | 'park' | 'finalize' | 'unfinalize',
	userId: string | null,
) {
	const existing = await prisma.teachingSession.findUnique({
		where: { id: sessionId },
		select: { participationTakenAt: true, participationTakenById: true },
	});
	if (!existing) return null;
	if (action === 'open' || action === 'unfinalize') {
		return prisma.teachingSession.update({
			where: { id: sessionId },
			data: {
				participationOpen: true,
				participationTakenById: userId ?? existing.participationTakenById,
			},
		});
	}
	if (action === 'park') {
		return prisma.teachingSession.update({
			where: { id: sessionId },
			data: {
				participationOpen: false,
				participationTakenAt: null,
			},
		});
	}
	return prisma.teachingSession.update({
		where: { id: sessionId },
		data: {
			participationOpen: false,
			participationTakenAt: existing.participationTakenAt ?? new Date(),
			participationTakenById: userId ?? existing.participationTakenById,
		},
	});
}

export async function setParticipationSessionOpen(
	sessionId: string,
	open: boolean,
	userId: string | null,
	_openedAt = new Date(),
) {
	return setParticipationSessionLifecycle(sessionId, open ? 'open' : 'park', userId);
}

export async function upsertParticipationMarks(
	sessionId: string,
	marks: Array<{ enrollmentId: string; points: number; note: string; recordedById: string | null }>,
) {
	await prisma.$transaction(async (transaction) => {
		const session = await transaction.teachingSession.findUnique({
			where: { id: sessionId },
			select: { participationOpen: true, isCancelled: true },
		});
		if (!session) throw new AppError('Không tìm thấy buổi học', 404, 'NOT_FOUND');
		if (session.isCancelled)
			throw new AppError('Buổi học đã hủy nên không chấm CP được', 422, 'VALIDATION');
		if (!session.participationOpen)
			throw new AppError('Hãy mở chấm CP tuần này trước khi lưu', 409, 'CONFLICT');
		for (const mark of marks) {
			if (mark.points === 0 && !mark.note) {
				await transaction.teachingParticipation.deleteMany({
					where: { sessionId, enrollmentId: mark.enrollmentId },
				});
				continue;
			}
			await transaction.teachingParticipation.upsert({
				where: { sessionId_enrollmentId: { sessionId, enrollmentId: mark.enrollmentId } },
				create: {
					sessionId,
					enrollmentId: mark.enrollmentId,
					points: mark.points,
					note: mark.note,
					recordedById: mark.recordedById,
					recordedAt: new Date(),
				},
				update: {
					points: mark.points,
					note: mark.note,
					recordedById: mark.recordedById,
					recordedAt: new Date(),
				},
			});
		}
	});
}

export function incrementGift(enrollmentId: string) {
	return prisma.teachingEnrollment.update({
		where: { id: enrollmentId },
		data: { giftCount: { increment: 1 } },
	});
}

export async function decrementGift(enrollmentId: string) {
	const updated = await prisma.teachingEnrollment.updateMany({
		where: { id: enrollmentId, giftCount: { gt: 0 } },
		data: { giftCount: { decrement: 1 } },
	});
	return updated.count > 0;
}

export function listCourses() {
	return prisma.teachingCourse.findMany({
		orderBy: [{ courseCode: 'asc' }, { courseName: 'asc' }],
		include: {
			_count: {
				select: {
					classes: true,
					decks: true,
				},
			},
			classes: {
				select: {
					id: true,
					status: true,
					_count: { select: { tutorials: true } },
				},
			},
			decks: {
				select: { status: true },
			},
		},
	});
}

export function getCourse(id: string) {
	return prisma.teachingCourse.findUnique({ where: { id } });
}

export function getCourseByCode(courseCode: string) {
	return prisma.teachingCourse.findUnique({ where: { courseCode } });
}

export async function enablePublishedDecksForClass(classId: string, courseId: string) {
	const decks = await prisma.activeRecallDeck.findMany({
		where: { courseId, status: 'PUBLISHED' },
		select: { id: true, position: true },
	});
	if (!decks.length) return;
	await prisma.teachingClassRecallDeck.createMany({
		data: decks.map((deck) => ({
			classId,
			deckId: deck.id,
			enabled: true,
			displayOrder: deck.position,
		})),
		skipDuplicates: true,
	});
}

export { prisma };
