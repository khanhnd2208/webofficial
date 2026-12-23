import { randomUUID } from 'node:crypto';

import type { NextResponse } from 'next/server';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { listTeachingClasses, listTeachingCourses } from '@/features/teaching';
import { prisma } from '@/lib/prisma';
import { invokeRoute, parseJson } from '@/test/helpers/apiRoute';

const session = vi.hoisted(() => ({
	current: null as null | { user: { id: string; email: string; name: string; role: string } },
}));

vi.mock('@/lib/auth', () => ({ auth: vi.fn(async () => session.current) }));

type Handler = Parameters<typeof invokeRoute>[0];
const routes = import.meta.glob<Record<string, Handler>>('./**/route.ts', { eager: true });
const METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;
const handlers = Object.entries(routes).flatMap(([path, module]) =>
	METHODS.filter((method) => module[method]).map((method) => ({
		name: `${method} ${path.slice(2, -'/route.ts'.length)}`,
		method,
		handler: module[method]!,
	})),
);

/** Everything a lecturer may call, always for their own class. All other handlers are admin only. */
const OPEN_TO_LECTURERS = [
	'GET classes/[classId]',
	'GET classes/[classId]/attendance-board',
	'GET classes/[classId]/enrollments',
	'GET classes/[classId]/export',
	'GET classes/[classId]/gradebook',
	'GET classes/[classId]/notes',
	'POST classes/[classId]/notes',
	'PUT classes/[classId]/notes',
	'PATCH classes/[classId]/notes/[noteId]',
	'DELETE classes/[classId]/notes/[noteId]',
	'POST classes/[classId]/notes/[noteId]/publish',
	'POST classes/[classId]/notes/[noteId]/unpublish',
	'GET classes/[classId]/public',
	'PATCH classes/[classId]/public',
	'GET classes/[classId]/recall',
	'PUT classes/[classId]/recall',
	'PATCH classes/[classId]/share',
	'GET courses/[courseId]/recall-arena/turns',
	'POST courses/[courseId]/recall-arena/turns',
	'PATCH enrollments/[enrollmentId]',
	'PATCH enrollments/[enrollmentId]/gift',
	'PATCH sessions/[sessionId]',
	'PUT sessions/[sessionId]/attendance',
	'PATCH sessions/[sessionId]/attendance/lock',
	'POST sessions/[sessionId]/attendance/start',
	'PUT sessions/[sessionId]/participation',
	'PATCH sessions/[sessionId]/participation/lock',
	'POST sessions/[sessionId]/recall-arena',
].sort();

const key = randomUUID().slice(0, 8);
const ME = `lecturer-${key}`;
const OTHER = `other-${key}`;
const DOB = new Date('2005-04-03T00:00:00.000Z');

async function createClass(teacherUserId: string, tag: string, courseId?: string) {
	const course = courseId
		? await prisma.teachingCourse.findUniqueOrThrow({ where: { id: courseId } })
		: await prisma.teachingCourse.create({
				data: { courseCode: `LA${tag}-${key}`, courseName: `Access ${tag}` },
			});
	const row = await prisma.teachingClass.create({
		data: {
			courseId: course.id,
			courseCode: course.courseCode,
			courseName: course.courseName,
			groupNo: `${tag}-${key}`,
			classCode: `${tag}-${key}`,
			term: 'T1',
			teacherUserId,
		},
	});
	const tutorial = await prisma.teachingTutorialClass.create({
		data: { classId: row.id, code: 'T1', name: 'T1' },
	});
	const student = await prisma.teachingStudent.create({
		data: {
			studentCode: `${tag}-${key}`,
			studentCodeNormalized: `${tag}-${key}`.toUpperCase(),
			familyName: 'Nguyễn',
			givenName: tag,
			dateOfBirth: DOB,
		},
	});
	const enrollment = await prisma.teachingEnrollment.create({
		data: { classId: row.id, studentId: student.id, orderNo: 1, tutorialClassId: tutorial.id },
	});
	const teachingSession = await prisma.teachingSession.create({
		data: { classId: row.id, tutorialClassId: tutorial.id, weekNumber: 1 },
	});
	const note = await prisma.teachingClassNote.create({
		data: { classId: row.id, draftTitle: tag },
	});
	return {
		courseId: course.id,
		classId: row.id,
		tutorialId: tutorial.id,
		studentId: student.id,
		enrollmentId: enrollment.id,
		sessionId: teachingSession.id,
		noteId: note.id,
	};
}

type Fixture = Awaited<ReturnType<typeof createClass>>;
let mine: Fixture;
let theirs: Fixture;
let sameCourse: Fixture;

function signIn(role: string, id: string) {
	session.current = { user: { id, email: `${id}@example.com`, name: id, role } };
}

function call(name: string, target: Fixture, body?: unknown, query = ''): Promise<NextResponse> {
	const entry = handlers.find((item) => item.name === name)!;
	return invokeRoute(entry.handler, {
		method: entry.method,
		url: `http://localhost/api/admin/teaching/x${query}`,
		body: entry.method === 'GET' ? undefined : (body ?? {}),
		params: { ...target, deckId: 'none', caseId: 'none', letterId: 'none' },
	});
}

beforeAll(async () => {
	mine = await createClass(ME, 'A');
	theirs = await createClass(OTHER, 'B');
	sameCourse = await createClass(OTHER, 'C', mine.courseId);
});

afterAll(async () => {
	const all = [mine, theirs, sameCourse];
	await prisma.teachingArenaTurn.deleteMany({ where: { courseId: mine.courseId } });
	await prisma.teachingClass.deleteMany({ where: { id: { in: all.map((x) => x.classId) } } });
	await prisma.teachingStudent.deleteMany({ where: { id: { in: all.map((x) => x.studentId) } } });
	await prisma.teachingCourse.deleteMany({ where: { id: { in: all.map((x) => x.courseId) } } });
});

describe('lecturer access to the teaching API', () => {
	it('answers 404 for another class on open routes and 403 on every other route', async () => {
		signIn('lecturer', ME);
		const open: string[] = [];
		for (const { name } of handlers.filter((item) => !item.name.includes('/groups'))) {
			const { status } = await call(name, theirs);
			expect([403, 404], `${name} answered ${status}`).toContain(status);
			if (status === 404) open.push(name);
		}
		expect(open.sort()).toEqual(OPEN_TO_LECTURERS);
	});

	it('turns away students and guests everywhere', async () => {
		for (const { name } of handlers.filter((item) => !item.name.includes('/groups'))) {
			signIn('student', ME);
			expect((await call(name, mine)).status, name).toBe(403);
			session.current = null;
			expect((await call(name, mine)).status, name).toBe(401);
		}
	});

	it('hides another class of the same course', async () => {
		signIn('lecturer', ME);
		expect((await call('GET classes/[classId]/gradebook', sameCourse)).status).toBe(404);
		const turn = {
			clientId: `${key}-x`,
			playedAt: Date.parse('2026-11-03T02:00:00.000Z'),
			result: 'pass',
		};
		const foreign = { ...turn, enrollmentId: sameCourse.enrollmentId };
		const own = { ...turn, clientId: `${key}-y`, enrollmentId: mine.enrollmentId };
		const record = 'POST courses/[courseId]/recall-arena/turns';
		expect((await call(record, mine, foreign)).status).toBeGreaterThanOrEqual(400);
		expect((await call(record, mine, own)).status).toBeLessThan(300);

		signIn('admin', 'admin');
		expect((await call(record, mine, foreign)).status).toBeLessThan(300);
		const history = 'GET courses/[courseId]/recall-arena/turns';
		expect(
			JSON.stringify(await parseJson(await call(history, mine, undefined, '?date=2026-11-03'))),
		).toContain(sameCourse.enrollmentId);
		signIn('lecturer', ME);
		const seen = JSON.stringify(
			await parseJson(await call(history, mine, undefined, '?date=2026-11-03')),
		);
		expect(seen).toContain(mine.enrollmentId);
		expect(seen).not.toContain(sameCourse.enrollmentId);
	});

	it('drops the calls a lecturer made in a class that moved to someone else, but keeps guests', async () => {
		signIn('lecturer', ME);
		const record = 'POST courses/[courseId]/recall-arena/turns';
		const turn = { playedAt: Date.parse('2026-11-04T02:00:00.000Z'), result: 'skip' };
		const moved = await createClass(ME, 'D', mine.courseId);
		try {
			const calls = [
				{ ...turn, clientId: `${key}-moved`, enrollmentId: moved.enrollmentId },
				{ ...turn, clientId: `${key}-guest`, guestName: 'Khách dự giờ' },
			];
			for (const body of calls) expect((await call(record, mine, body)).status).toBe(200);
			await prisma.teachingClass.update({
				where: { id: moved.classId },
				data: { teacherUserId: OTHER },
			});
			const seen = JSON.stringify(
				await parseJson(
					await call(
						'GET courses/[courseId]/recall-arena/turns',
						mine,
						undefined,
						'?date=2026-11-04',
					),
				),
			);
			expect(seen).not.toContain(moved.enrollmentId);
			expect(seen).toContain('Khách dự giờ');
		} finally {
			await prisma.teachingClass.delete({ where: { id: moved.classId } });
			await prisma.teachingStudent.delete({ where: { id: moved.studentId } });
		}
	});

	it('cannot reach another class through ids in the body or the note id', async () => {
		signIn('lecturer', ME);
		const mixed = { ...mine, noteId: theirs.noteId };
		const patched = await call('PATCH classes/[classId]/notes/[noteId]', mixed, { title: 'X' });
		expect(patched.status).toBe(404);
		// Open the week first, so only the student being someone else's can stop the save.
		await prisma.teachingSession.update({
			where: { id: mine.sessionId },
			data: { attendanceOpen: true },
		});
		const attendance = 'PUT sessions/[sessionId]/attendance';
		const mark = (enrollmentId: string) => ({ marks: [{ enrollmentId, status: 'PRESENT' }] });
		expect((await call(attendance, mine, mark(mine.enrollmentId))).status).toBe(200);
		expect((await call(attendance, mine, mark(theirs.enrollmentId))).status).toBe(404);
		expect(
			await prisma.teachingAttendance.count({ where: { enrollmentId: theirs.enrollmentId } }),
		).toBe(0);
	});

	it('never returns birth dates, phones or emails to a lecturer', async () => {
		const reads = handlers
			.map((item) => item.name)
			.filter((name) => name.startsWith('GET classes/[classId]') && !name.endsWith('/export'))
			.filter((name) => OPEN_TO_LECTURERS.includes(name));
		signIn('lecturer', ME);
		for (const name of reads) {
			const response = await call(name, mine);
			expect(response.status, name).toBe(200);
			expect(JSON.stringify(await response.json()), name).not.toMatch(
				/2005|"(dateOfBirth|phone|email)":"/,
			);
		}
		signIn('admin', 'admin');
		const full = await call('GET classes/[classId]/enrollments', mine);
		expect(JSON.stringify(await full.json())).toContain('2005-04-03');
	});

	it('lets a lecturer change the learning style and note, not the student record', async () => {
		signIn('lecturer', ME);
		const patch = 'PATCH enrollments/[enrollmentId]';
		expect((await call(patch, mine, { note: 'Hăng hái' })).status).toBe(200);
		expect((await call(patch, mine, { familyName: 'Đổi' })).status).toBeGreaterThanOrEqual(400);
		const row = await prisma.teachingEnrollment.findUniqueOrThrow({
			where: { id: mine.enrollmentId },
			include: { student: true },
		});
		expect(row.note).toBe('Hăng hái');
		expect(row.student.familyName).toBe('Nguyễn');
	});

	it('only reads an archived class, while the admin can still correct it', async () => {
		const history = 'courses/[courseId]/recall-arena/turns';
		const turn = {
			clientId: `${key}-archived`,
			playedAt: Date.parse('2026-11-05T02:00:00.000Z'),
			result: 'skip',
			enrollmentId: mine.enrollmentId,
		};
		const gift = 'PATCH enrollments/[enrollmentId]/gift';
		const setStatus = (status: 'ACTIVE' | 'ARCHIVED') =>
			prisma.teachingClass.update({ where: { id: mine.classId }, data: { status } });
		await setStatus('ARCHIVED');
		try {
			signIn('lecturer', ME);
			for (const name of OPEN_TO_LECTURERS) {
				const body = name.endsWith(history) ? turn : undefined;
				const response = await call(name, mine, body, '?date=2026-11-05');
				if (name.startsWith('GET')) {
					expect(response.status, name).toBe(200);
				} else {
					expect(response.status, name).toBe(409);
					expect(await response.json(), name).toMatchObject({ code: 'CLASS_ARCHIVED' });
				}
			}
			const guest = { ...turn, enrollmentId: undefined, guestName: 'Khách' };
			expect((await call(`POST ${history}`, mine, guest)).status).toBe(409);
			// Someone else's archived class still does not show that it exists.
			await prisma.teachingClass.update({
				where: { id: theirs.classId },
				data: { status: 'ARCHIVED' },
			});
			expect((await call(gift, theirs, { delta: 1 })).status).toBe(404);
			signIn('admin', 'admin');
			expect((await call(gift, mine, { delta: 1 })).status).toBe(200);
		} finally {
			await setStatus('ACTIVE');
		}
		signIn('lecturer', ME);
		expect((await call(gift, mine, { delta: 1 })).status).toBe(200);
	});

	it('lists only the classes and courses assigned to the lecturer', async () => {
		expect((await listTeachingClasses(ME)).map((row) => row.id)).toEqual([mine.classId]);
		const courses = await listTeachingCourses(ME);
		expect(courses.map((row) => row.id)).toEqual([mine.courseId]);
		expect(courses[0]).toMatchObject({ classCount: 1, activeClassCount: 1 });
	});
});
