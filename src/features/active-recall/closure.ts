import type { Prisma } from '@prisma/client';
import { z } from 'zod';

import { ENDED_TEACHING_COURSE_CODES, isEndedTeachingCourse } from '@/config/endedCourses';
import { AppError } from '@/lib/appError';
import { prisma } from '@/lib/prisma';

import type { AdminRecallClosure, RecallClosure } from './closureTime';

/**
 * Scheduled closing of a course's Active Recall (decks, Test yourself, Case Study, letters).
 * The course is closed while `from <= now < until`; a missing bound is open-ended, and with
 * both bounds empty the course is never closed. Only learner-facing reads honour this.
 *
 * A course listed in `@/config/endedCourses` is closed for good: learners get a goodbye, and
 * only its letters stay readable.
 */
export type RecallClosureWindow = {
	recallClosedFrom: Date | null;
	recallClosedUntil: Date | null;
};

export function isRecallClosed(window: RecallClosureWindow, now = new Date()) {
	const { recallClosedFrom: from, recallClosedUntil: until } = window;
	if (!from && !until) return false;
	if (from && from > now) return false;
	if (until && until <= now) return false;
	return true;
}

export function recallClosure(
	window: RecallClosureWindow & { courseCode?: string },
	now = new Date(),
): RecallClosure {
	if (isEndedTeachingCourse(window.courseCode))
		return { closed: true, reopensAt: null, ended: true };
	if (!isRecallClosed(window, now)) return { closed: false };
	return { closed: true, reopensAt: window.recallClosedUntil?.toISOString() ?? null };
}

/** Prisma filter for courses whose closing window does not cover `now`. */
function closureOpenWhere(now: Date): Prisma.TeachingCourseWhereInput {
	return {
		OR: [
			{ recallClosedFrom: null, recallClosedUntil: null },
			{ recallClosedFrom: { gt: now } },
			{ recallClosedUntil: { lte: now } },
		],
	};
}

/** Prisma filter for the courses that have ended (see `@/config/endedCourses`). */
export function endedCourseWhere(): Prisma.TeachingCourseWhereInput {
	return {
		OR: ENDED_TEACHING_COURSE_CODES.map((code) => ({
			courseCode: { contains: code, mode: 'insensitive' as const },
		})),
	};
}

/** Prisma filter for courses whose Active Recall is open at `now`. */
export function recallOpenCourseWhere(now = new Date()): {
	AND: Prisma.TeachingCourseWhereInput[];
} {
	return { AND: [closureOpenWhere(now), { NOT: endedCourseWhere() }] };
}

/** Prisma filter for courses whose letters learners may read: open now, or ended. */
export function recallLettersCourseWhere(now = new Date()): {
	OR: Prisma.TeachingCourseWhereInput[];
} {
	return { OR: [closureOpenWhere(now), endedCourseWhere()] };
}

const windowSelect = {
	courseCode: true,
	recallClosedFrom: true,
	recallClosedUntil: true,
} as const;

/** Closure state for a public course page; open when the course does not exist. */
export async function getRecallClosureForCourse(courseId: string): Promise<RecallClosure> {
	const course = await prisma.teachingCourse.findUnique({
		where: { id: courseId, status: 'ACTIVE' },
		select: windowSelect,
	});
	return course ? recallClosure(course) : { closed: false };
}

/** Closure state for a public class page; open when the class is not visible. */
export async function getRecallClosureForClass(classSlug: string): Promise<RecallClosure> {
	const teachingClass = await prisma.teachingClass.findFirst({
		where: { publicSlug: classSlug, attendanceVisible: true, status: 'ACTIVE' },
		select: { course: { select: windowSelect } },
	});
	return teachingClass ? recallClosure(teachingClass.course) : { closed: false };
}

/** Closure state for an old shared deck link (`/my-space/active-recall/[slug]`). */
export async function getRecallClosureForDeck(deckSlug: string): Promise<RecallClosure> {
	const deck = await prisma.activeRecallDeck.findFirst({
		where: { slug: deckSlug, status: 'PUBLISHED', course: { status: 'ACTIVE' } },
		select: { course: { select: windowSelect } },
	});
	return deck?.course ? recallClosure(deck.course) : { closed: false };
}

// ─── Admin ──────────────────────────────────────────────────────────────────

const instant = z.iso.datetime({ offset: true }).nullable();

export const recallClosureScheduleSchema = z
	.object({ closedFrom: instant, closedUntil: instant })
	.refine(
		(value) =>
			!value.closedFrom ||
			!value.closedUntil ||
			new Date(value.closedUntil) > new Date(value.closedFrom),
		{ message: 'Giờ mở lại phải sau giờ đóng', path: ['closedUntil'] },
	);

export type RecallClosureScheduleInput = z.infer<typeof recallClosureScheduleSchema>;

function toAdmin(window: RecallClosureWindow): AdminRecallClosure {
	return {
		closedFrom: window.recallClosedFrom?.toISOString() ?? null,
		closedUntil: window.recallClosedUntil?.toISOString() ?? null,
		closedNow: isRecallClosed(window),
	};
}

export async function getAdminRecallClosure(courseId: string): Promise<AdminRecallClosure> {
	const course = await prisma.teachingCourse.findUnique({
		where: { id: courseId },
		select: windowSelect,
	});
	if (!course) throw new AppError('Không tìm thấy môn học', 404, 'NOT_FOUND');
	return toAdmin(course);
}

/** Replaces the course's closing window; both null reopens Active Recall now. */
export async function setRecallClosure(
	courseId: string,
	input: RecallClosureScheduleInput,
): Promise<AdminRecallClosure> {
	const exists = await prisma.teachingCourse.findUnique({
		where: { id: courseId },
		select: { id: true },
	});
	if (!exists) throw new AppError('Không tìm thấy môn học', 404, 'NOT_FOUND');
	const saved = await prisma.teachingCourse.update({
		where: { id: courseId },
		data: {
			recallClosedFrom: input.closedFrom ? new Date(input.closedFrom) : null,
			recallClosedUntil: input.closedUntil ? new Date(input.closedUntil) : null,
		},
		select: windowSelect,
	});
	return toAdmin(saved);
}
