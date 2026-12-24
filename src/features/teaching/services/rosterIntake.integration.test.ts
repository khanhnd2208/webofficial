import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { prisma } from '@/lib/prisma';
import { disconnectTestPrisma } from '@/test/helpers/db.postgres';

import type { NormalizedTeachingStudentInput } from '../domain/rosterImport';
import { shareTeachingClass } from './attendanceBoardService';
import { createTeachingClass, deleteTeachingClass } from './classService';
import { addEnrollment, updateEnrollment, withdrawEnrollment } from './enrollmentService';
import { commitRosterImport, setupTeachingClassFromRoster } from './importService';

const key = Date.now().toString(36).toUpperCase();
let courseId = '';

function row(code: string, input: Partial<NormalizedTeachingStudentInput> = {}) {
	const studentCode = `${code}${key}`;
	return {
		key: studentCode,
		input: {
			sourceRow: 1,
			orderNo: null,
			studentCode,
			familyName: 'Nguyễn',
			givenName: code,
			homeClassCode: '',
			majorName: '',
			dateOfBirth: null,
			phone: null,
			email: null,
			tutorialCode: null,
			tutorialClassId: null,
			enrolledFromWeek: null,
			fieldErrors: {},
			...input,
		},
	};
}

async function newClass(groupNo: string) {
	const created = await createTeachingClass({ courseId, groupNo, term: `Intake ${key}` });
	const tutorial = await prisma.teachingTutorialClass.findFirstOrThrow({
		where: { classId: created.id },
	});
	return { classId: created.id, tutorialId: tutorial.id };
}

async function finalizeWeeks(tutorialClassId: string, weeks: number[]) {
	await prisma.teachingSession.updateMany({
		where: { tutorialClassId, weekNumber: { in: weeks } },
		data: { attendanceTakenAt: new Date(), attendanceOpen: false },
	});
}

function enrollmentOf(classId: string, code: string) {
	return prisma.teachingEnrollment.findFirstOrThrow({
		where: { classId, student: { studentCodeNormalized: `${code}${key}` } },
	});
}

beforeAll(async () => {
	const course = await prisma.teachingCourse.create({
		data: { courseCode: `INTAKE-${key}`, courseName: 'Roster intake' },
	});
	courseId = course.id;
});

afterAll(async () => {
	await prisma.teachingClass.deleteMany({ where: { courseId } });
	await prisma.teachingStudent.deleteMany({
		where: { studentCodeNormalized: { endsWith: key } },
	});
	await prisma.teachingCourse.deleteMany({ where: { id: courseId } });
	await disconnectTestPrisma();
});

describe('roster intake', () => {
	it('starts late students after the last finalized week, unless the list says otherwise', async () => {
		const { classId, tutorialId } = await newClass('W1');
		await commitRosterImport({ classId, rows: [row('A1')] });
		await finalizeWeeks(tutorialId, [1, 2, 4]);
		await commitRosterImport({ classId, rows: [row('A2'), row('A3', { enrolledFromWeek: 2 })] });
		await addEnrollment(classId, {
			studentCode: `A4${key}`,
			familyName: 'Nguyễn',
			givenName: 'A4',
		});

		expect((await enrollmentOf(classId, 'A1')).enrolledFromWeek).toBe(1);
		expect((await enrollmentOf(classId, 'A2')).enrolledFromWeek).toBe(5);
		expect((await enrollmentOf(classId, 'A3')).enrolledFromWeek).toBe(2);
		expect((await enrollmentOf(classId, 'A4')).enrolledFromWeek).toBe(5);
	});

	it('leaves a student in their tutorial when the list has no tutorial', async () => {
		const { classId } = await newClass('T2');
		const second = await prisma.teachingTutorialClass.create({
			data: { classId, code: 'T02', name: 'Tutorial 2', displayOrder: 1 },
		});
		await commitRosterImport({ classId, rows: [row('B1', { tutorialClassId: second.id })] });
		await commitRosterImport({ classId, rows: [row('B1', { majorName: 'Kinh tế' })] });
		expect((await enrollmentOf(classId, 'B1')).tutorialClassId).toBe(second.id);

		await withdrawEnrollment((await enrollmentOf(classId, 'B1')).id);
		await commitRosterImport({ classId, rows: [row('B1')] });
		expect(await enrollmentOf(classId, 'B1')).toMatchObject({
			status: 'ACTIVE',
			tutorialClassId: second.id,
		});
	});

	it('numbers rows without an order after the class instead of from 1 again', async () => {
		const { classId } = await newClass('N3');
		await commitRosterImport({ classId, rows: [row('C1'), row('C2')] });
		await commitRosterImport({ classId, rows: [row('C3'), row('C4', { orderNo: 7 }), row('C5')] });
		const orders = await Promise.all(
			['C1', 'C2', 'C3', 'C4', 'C5'].map(
				async (code) => (await enrollmentOf(classId, code)).orderNo,
			),
		);
		expect(orders).toEqual([1, 2, 8, 7, 9]);
	});

	it('gives a returning student their old number, tutorial and start week', async () => {
		const { classId, tutorialId } = await newClass('R4');
		await commitRosterImport({ classId, rows: [row('D1'), row('D2')] });
		await finalizeWeeks(tutorialId, [1]);
		await withdrawEnrollment((await enrollmentOf(classId, 'D1')).id);
		await addEnrollment(classId, {
			studentCode: `D1${key}`,
			familyName: 'Nguyễn',
			givenName: 'D1',
			confirmExisting: true,
		});
		expect(await enrollmentOf(classId, 'D1')).toMatchObject({
			status: 'ACTIVE',
			orderNo: 1,
			tutorialClassId: tutorialId,
			enrolledFromWeek: 1,
		});
	});

	it('stores contacts encrypted and uses the current gift rule for a class made from a list', async () => {
		const { gradebook } = await setupTeachingClassFromRoster({
			class: { courseId, groupNo: 'LIST', term: `Intake ${key}`, totalWeeks: 3 },
			rows: [row('LST', { phone: '0912345678', email: 'lst@example.com' })],
		});
		expect(gradebook.class.giftDeductionPoints).toBe(0.5);
		const stored = await prisma.teachingStudent.findUniqueOrThrow({
			where: { studentCodeNormalized: `LST${key}` },
		});
		expect(stored.phone).toMatch(/^enc:v1:/);
		expect(stored.email).toMatch(/^enc:v1:/);
	});

	it('clears a saved phone when asked and keeps it when it is left out', async () => {
		const { classId } = await newClass('PHONE');
		const { enrollmentId } = await addEnrollment(classId, {
			studentCode: `PHN${key}`,
			familyName: 'Nguyễn',
			givenName: 'PHN',
			phone: '0912345678',
		});
		const phone = async () =>
			(
				await prisma.teachingStudent.findUniqueOrThrow({
					where: { studentCodeNormalized: `PHN${key}` },
				})
			).phone;
		await updateEnrollment(enrollmentId, { givenName: 'Lan' });
		expect(await phone()).toMatch(/^enc:v1:/);
		await updateEnrollment(enrollmentId, { phone: null });
		expect(await phone()).toBeNull();
	});

	it('deletes an empty class that was shared once, but not while it is shared', async () => {
		const { classId } = await newClass('SHARED');
		await shareTeachingClass(classId, { shared: true });
		await expect(deleteTeachingClass(classId)).rejects.toMatchObject({ status: 409 });
		await shareTeachingClass(classId, { shared: false });
		await expect(deleteTeachingClass(classId)).resolves.toEqual({ id: classId });
	});
});
