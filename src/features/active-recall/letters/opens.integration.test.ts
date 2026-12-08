import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';

import { prisma } from '@/lib/prisma';

import { getRecallLetterOpenStats, recordRecallLetterOpens } from './opens';
import { getAdminRecallLetterBoard, setRecallLetterStatus } from './service';

describe('Recall letter opens with PostgreSQL', () => {
	const courses: string[] = [];

	afterEach(async () => {
		await prisma.recallLetter.deleteMany({ where: { courseId: { in: courses } } });
		await prisma.teachingClass.deleteMany({ where: { courseId: { in: courses } } });
		await prisma.teachingCourse.deleteMany({ where: { id: { in: courses.splice(0) } } });
	});

	async function course(withClass: boolean) {
		const code = `letter-open-${randomUUID()}`;
		const row = await prisma.teachingCourse.create({
			data: { courseCode: code, courseName: 'Open fixture' },
		});
		courses.push(row.id);
		const cls = withClass
			? await prisma.teachingClass.create({
					data: {
						courseId: row.id,
						courseCode: code,
						courseName: 'Open fixture',
						groupNo: '01',
						classCode: '01',
						term: '2026A',
						publicSlug: `${code}-01`,
						attendanceVisible: true,
					},
				})
			: null;
		const letter = await prisma.recallLetter.create({
			data: { courseId: row.id, title: 'Thư', bodyHtml: '<p>Chào</p>', status: 'PUBLISHED' },
		});
		return { course: row, cls, letter };
	}

	it('counts each browser once, keeps the first report, and splits by class page', async () => {
		const { course: c, cls, letter } = await course(true);
		const slug = cls!.publicSlug!;

		// Read before counting began, reported on a later visit to the class page.
		expect(
			await recordRecallLetterOpens('visitor-a', {
				letterIds: [letter.id],
				classSlug: slug,
				before: true,
			}),
		).toEqual({ recorded: 1 });
		// Opening it again changes nothing.
		expect(
			await recordRecallLetterOpens('visitor-a', { letterIds: [letter.id], before: false }),
		).toEqual({ recorded: 0 });
		await recordRecallLetterOpens('visitor-b', { letterIds: [letter.id], before: false });
		await recordRecallLetterOpens('visitor-c', {
			letterIds: [letter.id],
			classSlug: slug,
			before: false,
		});

		const stats = (await getRecallLetterOpenStats({ courseId: c.id })).get(letter.id)!;
		expect(stats.total).toBe(3);
		expect(stats.beforeTracking).toBe(1);
		expect(stats.byClass).toEqual(
			expect.arrayContaining([
				{ classId: cls!.id, count: 2 },
				{ classId: '', count: 1 },
			]),
		);

		const board = await getAdminRecallLetterBoard(c.id);
		expect(board.letters[0].opens.total).toBe(3);
		// Withdrawing the letter keeps its count in Studio.
		expect((await setRecallLetterStatus(c.id, letter.id, 'ARCHIVED')).opens.total).toBe(3);
	});

	it('ignores unsent letters and classes of another course', async () => {
		const { cls } = await course(true);
		const { course: other, letter } = await course(false);
		const draft = await prisma.recallLetter.create({
			data: { courseId: other.id, title: 'Nháp', bodyHtml: '<p>x</p>' },
		});

		expect(
			await recordRecallLetterOpens('visitor-a', {
				letterIds: [letter.id, draft.id, 'missing'],
				classSlug: cls!.publicSlug!,
				before: false,
			}),
		).toEqual({ recorded: 1 });
		const stats = await getRecallLetterOpenStats({ courseId: other.id });
		expect(stats.get(letter.id)?.byClass).toEqual([{ classId: '', count: 1 }]);
		expect(stats.has(draft.id)).toBe(false);
	});
});
