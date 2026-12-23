/**
 * Admin Dashboard Service
 * Aggregates stats for the focused operating dashboard:
 * new contact messages, active classes and Active Recall decks.
 * Teaching itself has its own workspace in My Space.
 */

import { prisma } from '@/lib/prisma';
import dbConnect from '@/lib/dbConnect';
import Inquiry from '@/models/Inquiry';
import { failedNotificationFilter } from '@/services/inquiryFilters';
import { analyticsPeriodBounds, vietnamIsoDay } from '@/components/admin/analytics/format';

export interface AdminOverviewStats {
	website: {
		newInquiries: number;
	};
	activeRecall: {
		decks: number;
		published: number;
	};
}

export async function getAdminOverviewStats(): Promise<AdminOverviewStats> {
	await dbConnect();

	const [newInquiries, decks, published] = await Promise.all([
		Inquiry.countDocuments({ status: 'NEW' }),
		prisma.activeRecallDeck.count(),
		prisma.activeRecallDeck.count({ where: { status: 'PUBLISHED' } }),
	]);

	return {
		website: { newInquiries },
		activeRecall: { decks, published },
	};
}

export interface AdminActiveClass {
	id: string;
	courseCode: string;
	courseName: string;
	classCode: string;
	groupNo: string;
	term: string;
	students: number;
	/** Slug of the student page, only while the class is shared with students. */
	sharedSlug: string | null;
}

/**
 * Active classes of active courses, most recently touched first, plus how many there are in all.
 * Read straight from Prisma so the shared admin overview does not depend on Teaching internals.
 */
export async function listActiveClasses(
	limit = 8,
	/** Limits the list to one lecturer's classes. */
	teacherUserId?: string,
): Promise<{ items: AdminActiveClass[]; total: number }> {
	const where = { status: 'ACTIVE', course: { status: 'ACTIVE' }, teacherUserId } as const;
	const [rows, total] = await Promise.all([
		prisma.teachingClass.findMany({
			where,
			orderBy: { updatedAt: 'desc' },
			take: limit,
			select: {
				id: true,
				courseCode: true,
				courseName: true,
				classCode: true,
				groupNo: true,
				term: true,
				publicSlug: true,
				attendanceVisible: true,
				_count: { select: { enrollments: { where: { status: 'ACTIVE' } } } },
			},
		}),
		prisma.teachingClass.count({ where }),
	]);
	return {
		total,
		items: rows.map(({ _count, publicSlug, attendanceVisible, ...row }) => ({
			...row,
			students: _count.enrollments,
			sharedSlug: attendanceVisible ? publicSlug : null,
		})),
	};
}

/** NEW contact messages, for the inbox count in the admin sidebar. */
export async function countNewInquiries(): Promise<number> {
	await dbConnect();
	return Inquiry.countDocuments({ status: 'NEW' });
}

export async function countFailedNotifications(): Promise<number> {
	await dbConnect();
	return Inquiry.countDocuments(failedNotificationFilter());
}

export interface AdminLearningPulse {
	days: number;
	learn: {
		activeLearners: number;
		previousActiveLearners: number;
		totalSeconds: number;
		previousTotalSeconds: number;
		completions: number;
		publishedCourses: number;
	};
	recall: {
		learners: number;
		previousLearners: number;
		sessions: number;
		totalSeconds: number;
		previousTotalSeconds: number;
		reveals: number;
	};
}

/** 7-day learning pulse across self-paced courses and Active Recall for the Admin overview. */
export async function getAdminLearningPulse(now = new Date()): Promise<AdminLearningPulse> {
	const days = 7;
	const endIso = vietnamIsoDay(now);
	const startIso = new Date(Date.parse(`${endIso}T00:00:00.000Z`) - (days - 1) * 86_400_000)
		.toISOString()
		.slice(0, 10);
	const bounds = analyticsPeriodBounds(startIso, endIso);

	const [learnNow, learnPrev, learnCompletions, publishedCourses, recallNow, recallPrev] =
		await Promise.all([
			prisma.$queryRaw<Array<{ learners: bigint; seconds: bigint }>>`
				SELECT COUNT(DISTINCT s."userId") AS learners,
					COALESCE(SUM(b."seconds"), 0) AS seconds
				FROM "LearnStudyBucket" b
				JOIN "LearnStudySession" s ON s.id = b."sessionId"
				WHERE b.day >= ${bounds.startDay} AND b.day <= ${bounds.endDay}
			`,
			prisma.$queryRaw<Array<{ learners: bigint; seconds: bigint }>>`
				SELECT COUNT(DISTINCT s."userId") AS learners,
					COALESCE(SUM(b."seconds"), 0) AS seconds
				FROM "LearnStudyBucket" b
				JOIN "LearnStudySession" s ON s.id = b."sessionId"
				WHERE b.day >= ${bounds.prevStartDay} AND b.day <= ${bounds.prevEndDay}
			`,
			prisma.learnSectionProgress.count({
				where: {
					completedAt: { gte: bounds.startUtc, lt: bounds.endExclusiveUtc },
					section: { type: 'READING' },
				},
			}),
			prisma.learnCourse.count({ where: { status: 'PUBLISHED' } }),
			prisma.$queryRaw<
				Array<{ learners: bigint; sessions: bigint; seconds: bigint; reveals: bigint }>
			>`
				SELECT COUNT(DISTINCT s."visitorId") FILTER (WHERE b.interactions > 0) AS learners,
					COUNT(DISTINCT v."sessionId") FILTER (WHERE b.interactions > 0) AS sessions,
					COALESCE(SUM(b."activeSeconds"), 0) AS seconds,
					COALESCE(SUM(b."answerReveals"), 0) AS reveals
				FROM "RecallStudyBucket" b
				JOIN "RecallStudyVisit" v ON v.id = b."visitId"
				JOIN "RecallStudySession" s ON s.id = v."sessionId"
				WHERE b.day >= ${bounds.startDay} AND b.day <= ${bounds.endDay}
			`,
			prisma.$queryRaw<Array<{ learners: bigint; seconds: bigint }>>`
				SELECT COUNT(DISTINCT s."visitorId") FILTER (WHERE b.interactions > 0) AS learners,
					COALESCE(SUM(b."activeSeconds"), 0) AS seconds
				FROM "RecallStudyBucket" b
				JOIN "RecallStudyVisit" v ON v.id = b."visitId"
				JOIN "RecallStudySession" s ON s.id = v."sessionId"
				WHERE b.day >= ${bounds.prevStartDay} AND b.day <= ${bounds.prevEndDay}
			`,
		]);

	return {
		days,
		learn: {
			activeLearners: Number(learnNow[0]?.learners ?? BigInt(0)),
			previousActiveLearners: Number(learnPrev[0]?.learners ?? BigInt(0)),
			totalSeconds: Number(learnNow[0]?.seconds ?? BigInt(0)),
			previousTotalSeconds: Number(learnPrev[0]?.seconds ?? BigInt(0)),
			completions: learnCompletions,
			publishedCourses,
		},
		recall: {
			learners: Number(recallNow[0]?.learners ?? BigInt(0)),
			previousLearners: Number(recallPrev[0]?.learners ?? BigInt(0)),
			sessions: Number(recallNow[0]?.sessions ?? BigInt(0)),
			totalSeconds: Number(recallNow[0]?.seconds ?? BigInt(0)),
			previousTotalSeconds: Number(recallPrev[0]?.seconds ?? BigInt(0)),
			reveals: Number(recallNow[0]?.reveals ?? BigInt(0)),
		},
	};
}
