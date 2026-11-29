import { buildRhythmFromDates, type AnalyticsRhythm } from '@/components/admin/analytics/format';
import { prisma } from '@/lib/prisma';
import { fillStudyDays, type LearnAnalyticsRange } from './studyReportTime';

export type LearnCourseComparisonRow = {
	id: string;
	slug: string;
	title: string;
	status: string;
	readingSectionCount: number;
	discussionSectionCount: number;
	visitors: number;
	visits: number;
	activeLearners: number;
	totalSeconds: number;
	avgSecondsPerActiveLearner: number;
	completionsInPeriod: number;
	completedCourseLearners: number;
	discussionLearners: number;
};

export type LearnOverviewReport = {
	range: {
		startIso: string;
		endIso: string;
		spanDays: number;
		presetDays: number | null;
		prevStartIso: string;
		prevEndIso: string;
	};
	totals: {
		visitors: number;
		visits: number;
		activeLearners: number;
		totalSeconds: number;
		averageSecondsPerActiveLearner: number;
		completionsInPeriod: number;
		returningLearners: number;
		multiDayLearners: number;
		discussionLearners: number;
		publishedCourseCount: number;
	};
	previousTotals: {
		visitors: number;
		visits: number;
		activeLearners: number;
		totalSeconds: number;
		completionsInPeriod: number;
	};
	daily: Array<{
		day: string;
		seconds: number;
		learners: number;
		sessions: number;
		averageSeconds: number;
	}>;
	rhythm: AnalyticsRhythm;
	courses: LearnCourseComparisonRow[];
	trackingSince: string | null;
};

export async function getLearnOverviewReport(
	range: LearnAnalyticsRange,
): Promise<LearnOverviewReport> {
	const {
		startDay,
		endDay,
		startUtc,
		endExclusiveUtc,
		prevStartDay,
		prevEndDay,
		prevStartUtc,
		prevEndExclusiveUtc,
		spanDays,
	} = range;

	const [
		courses,
		visitsNow,
		visitsPrev,
		activeNow,
		activePrev,
		retentionRows,
		discussionNow,
		completionsNow,
		completionsPrev,
		dailyRows,
		sessionTimestamps,
		perCourseVisits,
		perCourseBuckets,
		perCourseDiscussion,
		perCourseCompletions,
		allCompletionsByUserCourse,
		firstTracked,
	] = await prisma.$transaction(
		async (tx) =>
			Promise.all([
				tx.learnCourse.findMany({
					select: {
						id: true,
						slug: true,
						title: true,
						status: true,
						lessons: {
							select: {
								sections: {
									where: { type: { in: ['READING', 'DISCUSSION'] } },
									select: { type: true },
								},
							},
						},
					},
					orderBy: [{ position: 'asc' }, { title: 'asc' }],
				}),
				tx.$queryRaw<Array<{ visitors: bigint; visits: bigint }>>`
					SELECT COUNT(DISTINCT s."userId") AS visitors, COUNT(*) AS visits
					FROM "LearnStudySession" s
					WHERE (s."startedAt" >= ${startUtc} AND s."startedAt" < ${endExclusiveUtc})
						OR EXISTS (
							SELECT 1 FROM "LearnStudyBucket" b
							WHERE b."sessionId" = s.id AND b.day >= ${startDay} AND b.day <= ${endDay}
						)
				`,
				tx.$queryRaw<Array<{ visitors: bigint; visits: bigint }>>`
					SELECT COUNT(DISTINCT s."userId") AS visitors, COUNT(*) AS visits
					FROM "LearnStudySession" s
					WHERE (s."startedAt" >= ${prevStartUtc} AND s."startedAt" < ${prevEndExclusiveUtc})
						OR EXISTS (
							SELECT 1 FROM "LearnStudyBucket" b
							WHERE b."sessionId" = s.id AND b.day >= ${prevStartDay} AND b.day <= ${prevEndDay}
						)
				`,
				tx.$queryRaw<Array<{ count: bigint; seconds: bigint }>>`
					SELECT COUNT(DISTINCT s."userId") AS count, COALESCE(SUM(b.seconds), 0) AS seconds
					FROM "LearnStudyBucket" b
					JOIN "LearnStudySession" s ON s.id = b."sessionId"
					WHERE b.day >= ${startDay} AND b.day <= ${endDay}
				`,
				tx.$queryRaw<Array<{ count: bigint; seconds: bigint }>>`
					SELECT COUNT(DISTINCT s."userId") AS count, COALESCE(SUM(b.seconds), 0) AS seconds
					FROM "LearnStudyBucket" b
					JOIN "LearnStudySession" s ON s.id = b."sessionId"
					WHERE b.day >= ${prevStartDay} AND b.day <= ${prevEndDay}
				`,
				tx.$queryRaw<Array<{ returning: bigint; multiDay: bigint }>>`
					WITH current_users AS (
						SELECT s."userId", COUNT(DISTINCT b.day) AS days
						FROM "LearnStudyBucket" b
						JOIN "LearnStudySession" s ON s.id = b."sessionId"
						WHERE b.day >= ${startDay} AND b.day <= ${endDay}
						GROUP BY s."userId"
					)
					SELECT
						COUNT(*) FILTER (WHERE cu."userId" IN (
							SELECT DISTINCT s2."userId" FROM "LearnStudyBucket" b2
							JOIN "LearnStudySession" s2 ON s2.id = b2."sessionId"
							WHERE b2.day < ${startDay}
						)) AS returning,
						COUNT(*) FILTER (WHERE cu.days >= 2) AS "multiDay"
					FROM current_users cu
				`,
				tx.$queryRaw<Array<{ count: bigint }>>`
					SELECT COUNT(DISTINCT s."userId") AS count
					FROM "LearnStudyBucket" b
					JOIN "LearnStudySession" s ON s.id = b."sessionId"
					JOIN "LearnSection" sec ON sec.id = b."sectionId"
					WHERE b.day >= ${startDay} AND b.day <= ${endDay} AND sec.type = 'DISCUSSION'
				`,
				tx.learnSectionProgress.count({
					where: {
						completedAt: { gte: startUtc, lt: endExclusiveUtc },
						section: { type: 'READING' },
					},
				}),
				tx.learnSectionProgress.count({
					where: {
						completedAt: { gte: prevStartUtc, lt: prevEndExclusiveUtc },
						section: { type: 'READING' },
					},
				}),
				tx.$queryRaw<
					Array<{ day: Date; seconds: bigint; learnerCount: bigint; sessionCount: bigint }>
				>`
					SELECT b.day, SUM(b.seconds) AS seconds,
						COUNT(DISTINCT s."userId") AS "learnerCount",
						COUNT(DISTINCT s.id) AS "sessionCount"
					FROM "LearnStudyBucket" b
					JOIN "LearnStudySession" s ON s.id = b."sessionId"
					WHERE b.day >= ${startDay} AND b.day <= ${endDay}
					GROUP BY b.day ORDER BY b.day
				`,
				tx.learnStudySession.findMany({
					where: { startedAt: { gte: startUtc, lt: endExclusiveUtc } },
					select: { startedAt: true },
				}),
				tx.$queryRaw<Array<{ courseId: string; visitors: bigint; visits: bigint }>>`
					SELECT s."courseId", COUNT(DISTINCT s."userId") AS visitors, COUNT(*) AS visits
					FROM "LearnStudySession" s
					WHERE (s."startedAt" >= ${startUtc} AND s."startedAt" < ${endExclusiveUtc})
						OR EXISTS (
							SELECT 1 FROM "LearnStudyBucket" b
							WHERE b."sessionId" = s.id AND b.day >= ${startDay} AND b.day <= ${endDay}
						)
					GROUP BY s."courseId"
				`,
				tx.$queryRaw<Array<{ courseId: string; activeLearners: bigint; seconds: bigint }>>`
					SELECT s."courseId", COUNT(DISTINCT s."userId") AS "activeLearners",
						COALESCE(SUM(b.seconds), 0) AS seconds
					FROM "LearnStudyBucket" b
					JOIN "LearnStudySession" s ON s.id = b."sessionId"
					WHERE b.day >= ${startDay} AND b.day <= ${endDay}
					GROUP BY s."courseId"
				`,
				tx.$queryRaw<Array<{ courseId: string; learners: bigint }>>`
					SELECT s."courseId", COUNT(DISTINCT s."userId") AS learners
					FROM "LearnStudyBucket" b
					JOIN "LearnStudySession" s ON s.id = b."sessionId"
					JOIN "LearnSection" sec ON sec.id = b."sectionId"
					WHERE b.day >= ${startDay} AND b.day <= ${endDay} AND sec.type = 'DISCUSSION'
					GROUP BY s."courseId"
				`,
				tx.learnSectionProgress.groupBy({
					by: ['courseId'],
					where: {
						completedAt: { gte: startUtc, lt: endExclusiveUtc },
						section: { type: 'READING' },
					},
					_count: { _all: true },
				}),
				tx.learnSectionProgress.groupBy({
					by: ['courseId', 'userId'],
					where: { completedAt: { not: null }, section: { type: 'READING' } },
					_count: { _all: true },
				}),
				tx.$queryRaw<Array<{ firstTrackedAt: Date | null }>>`
					SELECT MIN("startedAt") AS "firstTrackedAt" FROM "LearnStudySession"
				`,
			]),
		{ isolationLevel: 'RepeatableRead' },
	);

	const visitsByCourse = new Map(
		perCourseVisits.map((r) => [
			r.courseId,
			{ visitors: Number(r.visitors), visits: Number(r.visits) },
		]),
	);
	const bucketsByCourse = new Map(
		perCourseBuckets.map((r) => [
			r.courseId,
			{ activeLearners: Number(r.activeLearners), seconds: Number(r.seconds) },
		]),
	);
	const discussionByCourse = new Map(
		perCourseDiscussion.map((r) => [r.courseId, Number(r.learners)]),
	);
	const completionsByCourse = new Map(perCourseCompletions.map((r) => [r.courseId, r._count._all]));

	const readingCountByCourse = new Map<string, number>();
	const discussionCountByCourse = new Map<string, number>();
	for (const course of courses) {
		let reading = 0;
		let discussion = 0;
		for (const lesson of course.lessons) {
			for (const sec of lesson.sections) {
				if (sec.type === 'READING') reading += 1;
				else if (sec.type === 'DISCUSSION') discussion += 1;
			}
		}
		readingCountByCourse.set(course.id, reading);
		discussionCountByCourse.set(course.id, discussion);
	}

	const finishedByCourse = new Map<string, number>();
	for (const row of allCompletionsByUserCourse) {
		const required = readingCountByCourse.get(row.courseId) ?? 0;
		if (required > 0 && row._count._all >= required) {
			finishedByCourse.set(row.courseId, (finishedByCourse.get(row.courseId) ?? 0) + 1);
		}
	}

	const activeLearners = Number(activeNow[0]?.count ?? BigInt(0));
	const totalSeconds = Number(activeNow[0]?.seconds ?? BigInt(0));

	return {
		range: {
			startIso: range.startIso,
			endIso: range.endIso,
			spanDays: range.spanDays,
			presetDays: range.presetDays,
			prevStartIso: range.prevStartIso,
			prevEndIso: range.prevEndIso,
		},
		totals: {
			visitors: Number(visitsNow[0]?.visitors ?? BigInt(0)),
			visits: Number(visitsNow[0]?.visits ?? BigInt(0)),
			activeLearners,
			totalSeconds,
			averageSecondsPerActiveLearner: activeLearners
				? Math.round(totalSeconds / activeLearners)
				: 0,
			completionsInPeriod: completionsNow,
			returningLearners: Number(retentionRows[0]?.returning ?? BigInt(0)),
			multiDayLearners: Number(retentionRows[0]?.multiDay ?? BigInt(0)),
			discussionLearners: Number(discussionNow[0]?.count ?? BigInt(0)),
			publishedCourseCount: courses.filter((c) => c.status === 'PUBLISHED').length,
		},
		previousTotals: {
			visitors: Number(visitsPrev[0]?.visitors ?? BigInt(0)),
			visits: Number(visitsPrev[0]?.visits ?? BigInt(0)),
			activeLearners: Number(activePrev[0]?.count ?? BigInt(0)),
			totalSeconds: Number(activePrev[0]?.seconds ?? BigInt(0)),
			completionsInPeriod: completionsPrev,
		},
		daily: fillStudyDays(
			startDay,
			spanDays,
			dailyRows.map((row) => ({
				day: row.day.toISOString().slice(0, 10),
				seconds: Number(row.seconds),
				learners: Number(row.learnerCount),
				sessions: Number(row.sessionCount),
				averageSeconds: Number(row.learnerCount)
					? Math.round(Number(row.seconds) / Number(row.learnerCount))
					: 0,
			})),
			{ seconds: 0, learners: 0, sessions: 0, averageSeconds: 0 },
		),
		rhythm: buildRhythmFromDates(sessionTimestamps.map((row) => row.startedAt)),
		courses: courses.map((course) => {
			const v = visitsByCourse.get(course.id) ?? { visitors: 0, visits: 0 };
			const b = bucketsByCourse.get(course.id) ?? { activeLearners: 0, seconds: 0 };
			return {
				id: course.id,
				slug: course.slug,
				title: course.title,
				status: course.status,
				readingSectionCount: readingCountByCourse.get(course.id) ?? 0,
				discussionSectionCount: discussionCountByCourse.get(course.id) ?? 0,
				visitors: v.visitors,
				visits: v.visits,
				activeLearners: b.activeLearners,
				totalSeconds: b.seconds,
				avgSecondsPerActiveLearner: b.activeLearners ? Math.round(b.seconds / b.activeLearners) : 0,
				completionsInPeriod: completionsByCourse.get(course.id) ?? 0,
				completedCourseLearners: finishedByCourse.get(course.id) ?? 0,
				discussionLearners: discussionByCourse.get(course.id) ?? 0,
			};
		}),
		trackingSince: firstTracked[0]?.firstTrackedAt?.toISOString() ?? null,
	};
}
