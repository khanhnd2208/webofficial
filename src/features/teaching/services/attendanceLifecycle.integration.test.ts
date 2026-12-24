import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { prisma } from '@/lib/prisma';
import { disconnectTestPrisma } from '@/test/helpers/db.postgres';

import { createTeachingClass } from './classService';
import { addEnrollment } from './enrollmentService';
import { saveAttendance, setAttendanceLifecycle } from './sessionService';

const key = Date.now().toString(36).toUpperCase();
let courseId = '';

beforeAll(async () => {
	const course = await prisma.teachingCourse.create({
		data: { courseCode: `ROLL-${key}`, courseName: 'Roll call' },
	});
	courseId = course.id;
});

afterAll(async () => {
	await prisma.teachingClass.deleteMany({ where: { courseId } });
	await prisma.teachingStudent.deleteMany({
		where: { studentCodeNormalized: { startsWith: `ROLL${key}` } },
	});
	await prisma.teachingCourse.deleteMany({ where: { id: courseId } });
	await disconnectTestPrisma();
});

describe('attendance week', () => {
	it('leaves students unmarked while open and counts blanks as absent once finalized', async () => {
		const { id: classId } = await createTeachingClass({
			courseId,
			groupNo: 'R1',
			term: `Roll ${key}`,
		});
		const session = await prisma.teachingSession.findFirstOrThrow({
			where: { classId, weekNumber: 1 },
		});
		const [here, blank] = await Promise.all(
			['1', '2'].map((suffix) =>
				addEnrollment(classId, {
					studentCode: `ROLL${key}${suffix}`,
					familyName: 'Nguyễn',
					givenName: suffix,
					tutorialClassId: session.tutorialClassId,
				}),
			),
		);

		const opened = await setAttendanceLifecycle(session.id, 'open');
		expect(opened.students.map((student) => student.marks)).toEqual([{}, {}]);

		await saveAttendance(session.id, {
			marks: [{ enrollmentId: here!.enrollmentId, status: 'PRESENT' }],
		});
		const finalized = await setAttendanceLifecycle(session.id, 'finalize');
		const byId = new Map(finalized.students.map((student) => [student.enrollmentId, student]));
		expect(byId.get(here!.enrollmentId)!.marks[session.id]?.status).toBe('PRESENT');
		expect(byId.get(blank!.enrollmentId)!.marks[session.id]?.status).toBe('ABSENT_UNEXCUSED');
		expect(byId.get(blank!.enrollmentId)!.cp.unexcusedAbsences).toBe(1);
	});
});
