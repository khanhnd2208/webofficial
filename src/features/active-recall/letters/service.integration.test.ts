import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';

import { prisma } from '@/lib/prisma';

import {
	createRecallLetter,
	deleteRecallLetter,
	getAdminRecallLetterBoard,
	listRecallLettersForClass,
	listRecallLettersForCourse,
	setRecallLetterStatus,
	updateRecallLetter,
} from './service';

describe('Recall letters with PostgreSQL', () => {
	const courses: string[] = [];

	afterEach(async () => {
		await prisma.recallLetter.deleteMany({ where: { courseId: { in: courses } } });
		await prisma.teachingClass.deleteMany({ where: { courseId: { in: courses } } });
		await prisma.teachingCourse.deleteMany({ where: { id: { in: courses.splice(0) } } });
	});

	async function fixture() {
		const code = `letter-test-${randomUUID()}`;
		const course = await prisma.teachingCourse.create({
			data: { courseCode: code, courseName: 'Letter fixture' },
		});
		courses.push(course.id);
		const [classA, classB] = await Promise.all(
			['01', '02'].map((groupNo) =>
				prisma.teachingClass.create({
					data: {
						courseId: course.id,
						courseCode: code,
						courseName: 'Letter fixture',
						groupNo,
						classCode: groupNo,
						term: '2026A',
					},
				}),
			),
		);
		return { course, classA, classB };
	}

	const base = {
		signature: 'Thầy Khánh',
		postscript: '',
		musicUrl: '',
		classIds: [] as string[],
	};

	it('shows course letters everywhere and class letters only to that class', async () => {
		const { course, classA, classB } = await fixture();
		const toCourse = await createRecallLetter(course.id, {
			...base,
			title: 'Cả môn',
			bodyHtml: '<p>Chào cả môn <script>alert(1)</script></p>',
			status: 'PUBLISHED',
		});
		await createRecallLetter(course.id, {
			...base,
			title: 'Lớp A',
			bodyHtml: '<p>Chào lớp A</p>',
			classIds: [classA.id],
			status: 'PUBLISHED',
		});
		await createRecallLetter(course.id, {
			...base,
			title: 'Nháp',
			bodyHtml: '<p>Chưa gửi</p>',
			status: 'DRAFT',
		});

		expect(toCourse.bodyHtml).not.toContain('script');
		expect((await listRecallLettersForCourse(course.id))[0].musicVideoId).toBeNull();
		expect(toCourse.publishedAt).not.toBeNull();

		expect((await listRecallLettersForCourse(course.id)).map((l) => l.title)).toEqual(['Cả môn']);
		const forA = await listRecallLettersForClass(course.id, classA.id);
		expect(forA.map((l) => [l.title, l.forClass]).sort()).toEqual([
			['Cả môn', false],
			['Lớp A', true],
		]);
		expect((await listRecallLettersForClass(course.id, classB.id)).map((l) => l.title)).toEqual([
			'Cả môn',
		]);

		const board = await getAdminRecallLetterBoard(course.id);
		expect(board.letters).toHaveLength(3);
		expect(board.classes.map((c) => c.label)).toEqual(['Lớp 01', 'Lớp 02']);
	});

	it('edits audience, archives, resends and deletes', async () => {
		const { course, classA, classB } = await fixture();
		const draft = await createRecallLetter(course.id, {
			...base,
			title: 'Thư',
			bodyHtml: '<p>Nội dung</p>',
			status: 'DRAFT',
		});
		expect(draft.publishedAt).toBeNull();

		const sent = await updateRecallLetter(course.id, draft.id, {
			...base,
			title: 'Thư đã sửa',
			bodyHtml: '<p>Nội dung mới</p>',
			signature: 'Người chấm điểm hơi gắt,\nThầy Khánh.',
			postscript: '(Viết một mạch)',
			musicUrl: 'https://youtu.be/dQw4w9WgXcQ',
			classIds: [classB.id],
			status: 'PUBLISHED',
			expectedUpdatedAt: draft.updatedAt,
		});
		expect(sent.classIds).toEqual([classB.id]);
		const [shown] = await listRecallLettersForClass(course.id, classB.id);
		expect(shown).toMatchObject({
			signature: 'Người chấm điểm hơi gắt,\nThầy Khánh.',
			postscript: '(Viết một mạch)',
			musicVideoId: 'dQw4w9WgXcQ',
		});
		expect(sent.publishedAt).not.toBeNull();
		expect(await listRecallLettersForClass(course.id, classA.id)).toEqual([]);

		await expect(
			updateRecallLetter(course.id, draft.id, {
				...base,
				title: 'Cũ',
				bodyHtml: '<p>x</p>',
				status: 'PUBLISHED',
				expectedUpdatedAt: draft.updatedAt,
			}),
		).rejects.toMatchObject({ status: 409 });

		await setRecallLetterStatus(course.id, draft.id, 'ARCHIVED');
		expect(await listRecallLettersForClass(course.id, classB.id)).toEqual([]);
		await setRecallLetterStatus(course.id, draft.id, 'PUBLISHED');
		expect(await listRecallLettersForClass(course.id, classB.id)).toHaveLength(1);

		await deleteRecallLetter(course.id, draft.id);
		expect((await getAdminRecallLetterBoard(course.id)).letters).toEqual([]);
	});

	it('rejects empty bodies and classes from another course', async () => {
		const { course } = await fixture();
		const other = await fixture();
		await expect(
			createRecallLetter(course.id, { ...base, title: 'T', bodyHtml: '<p> </p>', status: 'DRAFT' }),
		).rejects.toMatchObject({ status: 400 });
		await expect(
			createRecallLetter(course.id, {
				...base,
				title: 'T',
				bodyHtml: '<p>Hi</p>',
				classIds: [other.classA.id],
				status: 'DRAFT',
			}),
		).rejects.toMatchObject({ status: 400 });
	});
});
