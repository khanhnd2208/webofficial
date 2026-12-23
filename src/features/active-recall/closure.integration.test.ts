import { randomUUID } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';

import { prisma } from '@/lib/prisma';

import {
	getAdminRecallClosure,
	getRecallClosureForClass,
	getRecallClosureForCourse,
	getRecallClosureForDeck,
	setRecallClosure,
} from './closure';
import { getCaseStudyIndexForClass, getCaseStudyIndexForCourse } from './caseStudy/service';
import { listRecallLettersForClass, listRecallLettersForCourse } from './letters/service';
import {
	getPublishedRecallCourse,
	getPublishedRecallDeck,
	getPublishedRecallDeckForClass,
	getPublishedRecallDeckForCourse,
	listPublishedRecallCourses,
	listPublishedRecallDecksForClass,
	resolvePublicClassSlugForDeck,
} from './service';
import { getRecallTestForClass, getRecallTestForCourse } from './testYourself';

const hour = 60 * 60 * 1000;

describe('Active Recall closing schedule with PostgreSQL', () => {
	const courses: string[] = [];

	afterEach(async () => {
		await prisma.activeRecallDeck.deleteMany({ where: { courseId: { in: courses } } });
		await prisma.teachingClass.deleteMany({ where: { courseId: { in: courses } } });
		await prisma.teachingCourse.deleteMany({ where: { id: { in: courses.splice(0) } } });
	});

	async function fixture(endedAt: Date | null = null) {
		const key = randomUUID();
		const course = await prisma.teachingCourse.create({
			data: {
				courseCode: `closure-${key}`,
				endedAt,
				courseName: 'Closure fixture',
				caseStudyEnabled: true,
			},
		});
		courses.push(course.id);
		const teachingClass = await prisma.teachingClass.create({
			data: {
				courseId: course.id,
				courseCode: course.courseCode,
				courseName: course.courseName,
				groupNo: '01',
				classCode: '01',
				term: 'T1',
				publicSlug: `closure-${key}`,
				attendanceVisible: true,
			},
		});
		const deck = await prisma.activeRecallDeck.create({
			data: {
				slug: `closure-deck-${key}`,
				title: 'Bài 1',
				courseId: course.id,
				status: 'PUBLISHED',
				cards: { create: [{ question: 'Q?', answer: 'A', position: 0 }] },
				classLinks: { create: [{ classId: teachingClass.id }] },
			},
		});
		await prisma.recallCaseStudy.create({
			data: {
				courseId: course.id,
				lessonNumber: 1,
				lessonTitle: 'L1',
				number: 1,
				title: 'Case',
				context: 'Ctx',
				hints: [],
				questions: [],
				source: '',
			},
		});
		await prisma.recallLetter.create({
			data: { courseId: course.id, title: 'Thư', bodyHtml: '<p>Hi</p>', status: 'PUBLISHED' },
		});
		return { course, teachingClass, deck };
	}

	async function visibility(fx: Awaited<ReturnType<typeof fixture>>) {
		const { course, teachingClass, deck } = fx;
		const slug = teachingClass.publicSlug!;
		return [
			Boolean(await getPublishedRecallCourse(course.id)),
			(await listPublishedRecallCourses()).some((item) => item.id === course.id),
			Boolean(await getPublishedRecallDeckForCourse(course.id, deck.slug)),
			Boolean(await getPublishedRecallDeck(deck.slug)),
			Boolean(await getPublishedRecallDeckForClass(slug, deck.slug)),
			(await listPublishedRecallDecksForClass(teachingClass.id)).length > 0,
			Boolean(await resolvePublicClassSlugForDeck(deck.slug)),
			Boolean(await getRecallTestForCourse(course.id)),
			Boolean(await getRecallTestForClass(slug)),
			Boolean(await getCaseStudyIndexForCourse(course.id)),
			Boolean(await getCaseStudyIndexForClass(slug)),
			(await listRecallLettersForCourse(course.id)).length > 0,
			(await listRecallLettersForClass(course.id, teachingClass.id)).length > 0,
		];
	}

	it('hides every learner read while closed and restores them after', async () => {
		const fx = await fixture();
		const slug = fx.teachingClass.publicSlug!;
		expect(await visibility(fx)).toEqual(Array(13).fill(true));

		const reopen = new Date(Date.now() + hour).toISOString();
		const saved = await setRecallClosure(fx.course.id, { closedFrom: null, closedUntil: reopen });
		expect(saved).toEqual({ closedFrom: null, closedUntil: reopen, closedNow: true });
		expect(await visibility(fx)).toEqual(Array(13).fill(false));
		expect(await getRecallClosureForClass(slug)).toEqual({ closed: true, reopensAt: reopen });

		await setRecallClosure(fx.course.id, { closedFrom: null, closedUntil: null });
		expect(await visibility(fx)).toEqual(Array(13).fill(true));
		expect(await getRecallClosureForClass(slug)).toEqual({ closed: false });
	});

	it('stays open before a scheduled close and after the reopen time', async () => {
		const fx = await fixture();
		await setRecallClosure(fx.course.id, {
			closedFrom: new Date(Date.now() + hour).toISOString(),
			closedUntil: new Date(Date.now() + 2 * hour).toISOString(),
		});
		expect((await getAdminRecallClosure(fx.course.id)).closedNow).toBe(false);
		expect(await visibility(fx)).toEqual(Array(13).fill(true));

		await setRecallClosure(fx.course.id, {
			closedFrom: new Date(Date.now() - 2 * hour).toISOString(),
			closedUntil: new Date(Date.now() - hour).toISOString(),
		});
		expect(await visibility(fx)).toEqual(Array(13).fill(true));
	});

	it('says goodbye for an ended course but keeps its letters readable', async () => {
		const fx = await fixture(new Date());
		const slug = fx.teachingClass.publicSlug!;
		const goodbye = { closed: true, reopensAt: null, ended: true };
		expect(await visibility(fx)).toEqual([...Array(11).fill(false), true, true]);
		expect(await getRecallClosureForCourse(fx.course.id)).toEqual(goodbye);
		expect(await getRecallClosureForClass(slug)).toEqual(goodbye);
		expect(await getRecallClosureForDeck(fx.deck.slug)).toEqual(goodbye);

		// A temporary closing on top does not hide the letters of an ended course.
		await setRecallClosure(fx.course.id, {
			closedFrom: null,
			closedUntil: new Date(Date.now() + hour).toISOString(),
		});
		expect(await visibility(fx)).toEqual([...Array(11).fill(false), true, true]);
	});
});
