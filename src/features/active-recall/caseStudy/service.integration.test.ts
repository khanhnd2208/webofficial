import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';

import { prisma } from '@/lib/prisma';

import {
	countOpenCaseStudies,
	deleteCaseStudy,
	getAdminCaseStudyBoard,
	getCaseStudyForClass,
	getCaseStudyForCourse,
	getCaseStudyIndexForClass,
	getCaseStudyIndexForCourse,
	importCaseStudies,
	previewCaseStudyImport,
	setCaseStudyEnabled,
	updateCaseStudySource,
	updateCaseStudyStatus,
} from './service';

const caseBlock = (
	number: number,
	title: string,
	answer = 'Model [T]theory[/T].',
) => `#CASE ${number} | ${title}
[INTRO]Intro ${number}[/INTRO]
[CONTEXT]Context ${number}.[/CONTEXT]
[TEACHER_NOTE]Secret note ${number}[/TEACHER_NOTE]
[QUESTION a]Question ${number}?[/QUESTION]
[HINT]
- [x] Right
- [ ] Wrong
[/HINT]
[ANSWER a]${answer}[/ANSWER]
[MISTAKE a]Mistake ${number}.[/MISTAKE]
#END CASE`;

const LESSON = `#LESSON 1 | Managing HR\n\n${caseBlock(1, 'First')}\n\n${caseBlock(2, 'Second')}`;

describe('Case Study service with PostgreSQL', () => {
	const courses: string[] = [];

	afterEach(async () => {
		await prisma.teachingClass.deleteMany({ where: { courseId: { in: courses } } });
		await prisma.teachingCourse.deleteMany({ where: { id: { in: courses.splice(0) } } });
	});

	async function fixture() {
		const course = await prisma.teachingCourse.create({
			data: { courseCode: `case-test-${randomUUID()}`, courseName: 'Case fixture' },
		});
		courses.push(course.id);
		return course;
	}

	it('previews, imports and updates cases by lesson and number, keeping status', async () => {
		const course = await fixture();
		const preview = await previewCaseStudyImport(course.id, LESSON);
		expect(preview.errors).toEqual([]);
		expect(preview.cases.map((item) => item.action)).toEqual(['create', 'create']);

		expect(await importCaseStudies(course.id, LESSON)).toEqual({ created: 2, updated: 0 });
		const board = await getAdminCaseStudyBoard(course.id);
		expect(board.enabled).toBe(false);
		expect(board.cases.map((item) => [item.lessonNumber, item.number, item.status])).toEqual([
			[1, 1, 'PUBLISHED'],
			[1, 2, 'PUBLISHED'],
		]);
		expect(board.cases[0].teacherNote).toBe('Secret note 1');

		await updateCaseStudyStatus(course.id, board.cases[1].id, 'DRAFT');
		const again = `#LESSON 1 | Managing HR\n${caseBlock(2, 'Second, revised')}\n${caseBlock(3, 'Third')}`;
		expect(
			(await previewCaseStudyImport(course.id, again)).cases.map((item) => item.action),
		).toEqual(['update', 'create']);
		expect(await importCaseStudies(course.id, again)).toEqual({ created: 1, updated: 1 });
		const after = await getAdminCaseStudyBoard(course.id);
		expect(after.cases.map((item) => [item.number, item.title, item.status])).toEqual([
			[1, 'First', 'PUBLISHED'],
			[2, 'Second, revised', 'DRAFT'],
			[3, 'Third', 'PUBLISHED'],
		]);
	});

	it('rejects invalid text without saving anything', async () => {
		const course = await fixture();
		await expect(
			importCaseStudies(course.id, '#CASE 1 | Broken\n[CONTEXT]x[/CONTEXT]\n#END CASE'),
		).rejects.toMatchObject({ status: 400, code: 'CASE_PARSE' });
		expect((await getAdminCaseStudyBoard(course.id)).cases).toEqual([]);
	});

	it('edits one case from its source and blocks a number that is taken', async () => {
		const course = await fixture();
		await importCaseStudies(course.id, LESSON);
		const [first] = (await getAdminCaseStudyBoard(course.id)).cases;
		const saved = await updateCaseStudySource(
			course.id,
			first.id,
			caseBlock(1, 'First edited', 'New [T]answer[/T].'),
		);
		expect(saved).toMatchObject({
			lessonNumber: 1,
			lessonTitle: 'Managing HR',
			title: 'First edited',
		});
		await expect(
			updateCaseStudySource(course.id, first.id, caseBlock(2, 'Clash')),
		).rejects.toMatchObject({ status: 409 });
	});

	it('shows students only published cases, only when switched on, and never the teacher note', async () => {
		const course = await fixture();
		await importCaseStudies(course.id, LESSON);
		const [first, second] = (await getAdminCaseStudyBoard(course.id)).cases;
		const teachingClass = await prisma.teachingClass.create({
			data: {
				courseId: course.id,
				courseCode: course.courseCode,
				courseName: course.courseName,
				groupNo: '01',
				term: 'HK1',
				publicSlug: `case-class-${randomUUID()}`,
				attendanceVisible: true,
			},
		});

		expect(await countOpenCaseStudies(course.id)).toBe(0);
		expect(await getCaseStudyIndexForCourse(course.id)).toBeNull();
		expect(await getCaseStudyIndexForClass(teachingClass.publicSlug!)).toBeNull();

		await setCaseStudyEnabled(course.id, true);
		await updateCaseStudyStatus(course.id, second.id, 'DRAFT');
		expect(await countOpenCaseStudies(course.id)).toBe(1);
		const index = await getCaseStudyIndexForClass(teachingClass.publicSlug!);
		expect(index?.cases.map((item) => item.id)).toEqual([first.id]);

		const detail = await getCaseStudyForCourse(course.id, first.id);
		expect(detail?.caseStudy).toMatchObject({
			title: 'First',
			intro: 'Intro 1',
			context: 'Context 1.',
			hints: [
				{ label: 'Right', correct: true },
				{ label: 'Wrong', correct: false },
			],
		});
		expect(JSON.stringify(detail)).not.toContain('Secret note');
		expect(detail?.previousId).toBeNull();
		expect(detail?.nextId).toBeNull();
		expect(await getCaseStudyForClass(teachingClass.publicSlug!, second.id)).toBeNull();

		await deleteCaseStudy(course.id, first.id);
		expect(await countOpenCaseStudies(course.id)).toBe(0);
	});
});
