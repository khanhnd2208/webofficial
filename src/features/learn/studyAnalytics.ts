import { randomUUID } from 'node:crypto';

import { buildRhythmFromDates, type AnalyticsRhythm } from '@/components/admin/analytics/format';
import { AppError } from '@/lib/appError';
import dbConnect from '@/lib/dbConnect';
import { prisma } from '@/lib/prisma';
import User from '@/models/User';
import { classifySectionPace, type LearnSectionPace } from './studyInsights';
import {
	fillStudyDays,
	rangeFromDays,
	studyReportPage,
	type LearnAnalyticsRange,
} from './studyReportTime';

const LEASE_MS = 2 * 60_000;
const SESSION_GAP_MS = 30 * 60_000;
const MAX_HEARTBEAT_SECONDS = 75;
const DORMANT_MS = 14 * 24 * 60 * 60_000;

export type LearnLearnerStatus = 'completed' | 'active' | 'browse_only' | 'dormant';

export type LearnCurriculumSectionRow = {
	sectionId: string;
	lessonId: string;
	lessonTitle: string;
	lessonIndex: number;
	title: string;
	type: 'READING' | 'DISCUSSION';
	estimatedMinutes: number;
	learners: number;
	seconds: number;
	avgSeconds: number;
	completedCount: number;
	completedInPeriod: number;
	notesCount: number;
	pace: LearnSectionPace;
};

export async function beginLearnStudy(input: {
	sessionId: string;
	clientId: string;
	claimLease: boolean;
	courseSlug: string;
	userId: string;
}) {
	const course = await prisma.learnCourse.findFirst({
		where: { slug: input.courseSlug, status: 'PUBLISHED' },
		select: { id: true },
	});
	if (!course) throw new AppError('Không tìm thấy khóa học', 404);

	const existing = await prisma.learnStudySession.findUnique({ where: { id: input.sessionId } });
	let sessionId = input.sessionId;
	const now = new Date();
	if (existing && (existing.userId !== input.userId || existing.courseId !== course.id)) {
		throw new AppError('Phiên học không hợp lệ', 409);
	}
	if (
		existing &&
		(existing.endedAt || now.getTime() - existing.lastActivityAt.getTime() > SESSION_GAP_MS)
	) {
		await prisma.learnStudyLease.deleteMany({ where: { userId: input.userId, sessionId } });
		await prisma.learnStudySession.updateMany({
			where: { id: sessionId, endedAt: null },
			data: { endedAt: now },
		});
		sessionId = randomUUID();
	}
	const session = await prisma.learnStudySession.upsert({
		where: { id: sessionId },
		create: {
			id: sessionId,
			userId: input.userId,
			courseId: course.id,
			startedAt: now,
			lastActivityAt: now,
		},
		update: {},
	});
	if (session.userId !== input.userId || session.courseId !== course.id)
		throw new AppError('Phiên học không hợp lệ', 409);
	if (!input.claimLease)
		return { sessionId, leaseGranted: false, lastSequence: session.lastSequence };

	const lease = await prisma.$transaction(async (tx) => {
		const rows = await tx.$queryRaw<Array<{ sessionId: string }>>`
			INSERT INTO "LearnStudyLease" ("userId", "sessionId", "clientId", "expiresAt", "updatedAt")
			VALUES (${input.userId}, ${sessionId}, ${input.clientId}, ${new Date(now.getTime() + LEASE_MS)}, ${now})
			ON CONFLICT ("userId") DO UPDATE SET
				"sessionId" = EXCLUDED."sessionId",
				"clientId" = EXCLUDED."clientId",
				"expiresAt" = EXCLUDED."expiresAt",
				"updatedAt" = EXCLUDED."updatedAt"
			WHERE ("LearnStudyLease"."sessionId" = EXCLUDED."sessionId" AND "LearnStudyLease"."clientId" = EXCLUDED."clientId")
				OR "LearnStudyLease"."expiresAt" <= ${now}
			RETURNING "sessionId"
		`;
		return rows[0]?.sessionId === sessionId;
	});
	return { sessionId, leaseGranted: lease, lastSequence: session.lastSequence };
}

function vietnamDay(date: Date): Date {
	const local = new Date(date.getTime() + 7 * 60 * 60_000);
	return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()));
}

export async function heartbeatLearnStudy(input: {
	userId: string;
	sessionId: string;
	clientId: string;
	sequence: number;
	seconds: number;
	sectionId: string | null;
	active: boolean;
	releaseLease: boolean;
}) {
	if (!Number.isSafeInteger(input.sequence) || input.sequence < 0)
		throw new AppError('Số thứ tự không hợp lệ', 400);
	if (
		!Number.isSafeInteger(input.seconds) ||
		input.seconds < 0 ||
		input.seconds > MAX_HEARTBEAT_SECONDS
	) {
		throw new AppError('Khoảng thời gian cập nhật không hợp lệ', 400);
	}
	return prisma.$transaction(async (tx) => {
		const now = new Date();
		const [lease] = await tx.$queryRaw<
			Array<{ sessionId: string; clientId: string; expiresAt: Date; updatedAt: Date }>
		>`
			SELECT "sessionId", "clientId", "expiresAt", "updatedAt" FROM "LearnStudyLease"
			WHERE "userId" = ${input.userId} FOR UPDATE
		`;
		if (
			!lease ||
			lease.sessionId !== input.sessionId ||
			lease.clientId !== input.clientId ||
			lease.expiresAt <= now
		)
			return { accepted: false, seconds: 0 };
		const [session] = await tx.$queryRaw<
			Array<{
				id: string;
				userId: string;
				courseId: string;
				endedAt: Date | null;
				lastSequence: number;
				lastHeartbeatAt: Date;
			}>
		>`
			SELECT "id", "userId", "courseId", "endedAt", "lastSequence", "lastHeartbeatAt"
			FROM "LearnStudySession" WHERE "id" = ${input.sessionId} FOR UPDATE
		`;
		if (!session || session.userId !== input.userId || session.endedAt)
			throw new AppError('Phiên học không còn hợp lệ', 409);
		if (input.sequence <= session.lastSequence)
			return { accepted: true, duplicate: true, seconds: 0 };
		const intervalStart = new Date(
			Math.max(session.lastHeartbeatAt.getTime(), lease.updatedAt.getTime()),
		);
		const elapsedSeconds = Math.max(
			0,
			Math.floor((now.getTime() - intervalStart.getTime()) / 1000),
		);
		const acceptedSeconds = input.sectionId
			? Math.min(input.seconds, MAX_HEARTBEAT_SECONDS, elapsedSeconds)
			: 0;

		let section: { id: string; title: string } | null = null;
		if (input.sectionId) {
			section = await tx.learnSection.findFirst({
				where: { id: input.sectionId, lesson: { courseId: session.courseId } },
				select: { id: true, title: true },
			});
			if (!section) throw new AppError('Mục học không thuộc khóa học này', 400);
		}

		// Renew the lease atomically so a heartbeat cannot count after another
		// device has taken ownership of the learner's active timer.
		const leaseRenewed = await tx.learnStudyLease.updateMany({
			where: { userId: input.userId, sessionId: session.id, expiresAt: { gt: now } },
			data: {
				expiresAt: new Date(now.getTime() + (input.releaseLease ? 0 : LEASE_MS)),
				updatedAt: now,
			},
		});
		if (!leaseRenewed.count) return { accepted: false, seconds: 0 };

		// Compare-and-set makes an identical in-flight retry idempotent even when
		// the first HTTP response was lost and both database transactions overlap.
		const sessionUpdated = await tx.learnStudySession.updateMany({
			where: {
				id: session.id,
				userId: input.userId,
				endedAt: null,
				lastSequence: { lt: input.sequence },
			},
			data: {
				lastSequence: input.sequence,
				lastHeartbeatAt: now,
				...(input.active || acceptedSeconds > 0 ? { lastActivityAt: now } : {}),
				totalActiveSeconds: { increment: acceptedSeconds },
			},
		});
		if (!sessionUpdated.count) return { accepted: true, duplicate: true, seconds: 0 };

		if (section && acceptedSeconds > 0) {
			const endDay = vietnamDay(now);
			const startDay = vietnamDay(intervalStart);
			const buckets = [{ day: endDay, seconds: acceptedSeconds }];
			if (startDay.getTime() !== endDay.getTime()) {
				const midnightUtc = new Date(endDay.getTime() - 7 * 60 * 60_000);
				const intervalMs = now.getTime() - intervalStart.getTime();
				const beforeMidnight = Math.max(0, midnightUtc.getTime() - intervalStart.getTime());
				const secondsBefore = Math.min(
					acceptedSeconds,
					Math.round((acceptedSeconds * beforeMidnight) / intervalMs),
				);
				buckets.splice(
					0,
					1,
					{ day: startDay, seconds: secondsBefore },
					{ day: endDay, seconds: acceptedSeconds - secondsBefore },
				);
			}
			for (const bucket of buckets) {
				if (!bucket.seconds) continue;
				await tx.learnStudyBucket.upsert({
					where: {
						sessionId_sectionId_day: {
							sessionId: session.id,
							sectionId: section.id,
							day: bucket.day,
						},
					},
					create: {
						sessionId: session.id,
						sectionId: section.id,
						sectionTitle: section.title,
						day: bucket.day,
						seconds: bucket.seconds,
					},
					update: { seconds: { increment: bucket.seconds } },
				});
			}
		}
		return { accepted: true, duplicate: false, seconds: acceptedSeconds };
	});
}

export async function getLearnStudyReport(
	courseSlug: string,
	daysOrRange: number | LearnAnalyticsRange,
	requestedPage = 1,
	options?: { pageSize?: number },
) {
	const range = typeof daysOrRange === 'number' ? rangeFromDays(daysOrRange) : daysOrRange;
	const {
		spanDays,
		startDay,
		endDay,
		startUtc,
		endExclusiveUtc,
		prevStartDay,
		prevEndDay,
		prevStartUtc,
		prevEndExclusiveUtc,
	} = range;
	const page = studyReportPage(requestedPage);
	const pageSize = options?.pageSize ?? 50;
	const course = await prisma.learnCourse.findUnique({
		where: { slug: courseSlug },
		select: {
			id: true,
			slug: true,
			title: true,
			lessons: {
				orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
				select: {
					id: true,
					title: true,
					sections: {
						where: { type: { in: ['READING', 'DISCUSSION'] } },
						orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
						select: { id: true, title: true, type: true, estimatedMinutes: true },
					},
				},
			},
		},
	});
	if (!course) throw new AppError('Không tìm thấy khóa học', 404);

	const [
		visits,
		prevVisits,
		activeUsers,
		prevActiveUsers,
		retentionRows,
		discussionUsers,
		firstTracked,
		daily,
		sections,
		learners,
		sessionTimestamps,
		allSectionProgress,
		allTimeSessionUsers,
	] = await prisma.$transaction(
		async (tx) =>
			Promise.all([
				tx.$queryRaw<Array<{ learnerCount: bigint; visitCount: bigint }>>`
					SELECT COUNT(DISTINCT s."userId") AS "learnerCount",
						COUNT(*) AS "visitCount"
					FROM "LearnStudySession" s WHERE s."courseId" = ${course.id}
					AND ((s."startedAt" >= ${startUtc} AND s."startedAt" < ${endExclusiveUtc}) OR EXISTS (
						SELECT 1 FROM "LearnStudyBucket" b
						WHERE b."sessionId" = s.id AND b.day >= ${startDay} AND b.day <= ${endDay}
					))
				`,
				tx.$queryRaw<Array<{ learnerCount: bigint; visitCount: bigint }>>`
					SELECT COUNT(DISTINCT s."userId") AS "learnerCount",
						COUNT(*) AS "visitCount"
					FROM "LearnStudySession" s WHERE s."courseId" = ${course.id}
					AND ((s."startedAt" >= ${prevStartUtc} AND s."startedAt" < ${prevEndExclusiveUtc}) OR EXISTS (
						SELECT 1 FROM "LearnStudyBucket" b
						WHERE b."sessionId" = s.id AND b.day >= ${prevStartDay} AND b.day <= ${prevEndDay}
					))
				`,
				tx.$queryRaw<Array<{ count: bigint }>>`
					SELECT COUNT(DISTINCT s."userId") AS count FROM "LearnStudyBucket" b
					JOIN "LearnStudySession" s ON s."id" = b."sessionId"
					WHERE s."courseId" = ${course.id} AND b."day" >= ${startDay} AND b."day" <= ${endDay}
				`,
				tx.$queryRaw<Array<{ count: bigint; seconds: bigint }>>`
					SELECT COUNT(DISTINCT s."userId") AS count, COALESCE(SUM(b."seconds"), 0) AS seconds
					FROM "LearnStudyBucket" b
					JOIN "LearnStudySession" s ON s."id" = b."sessionId"
					WHERE s."courseId" = ${course.id} AND b."day" >= ${prevStartDay} AND b."day" <= ${prevEndDay}
				`,
				tx.$queryRaw<Array<{ returning: bigint; multiDay: bigint }>>`
					WITH current_users AS (
						SELECT s."userId", COUNT(DISTINCT b.day) AS days
						FROM "LearnStudyBucket" b
						JOIN "LearnStudySession" s ON s.id = b."sessionId"
						WHERE s."courseId" = ${course.id} AND b.day >= ${startDay} AND b.day <= ${endDay}
						GROUP BY s."userId"
					)
					SELECT
						COUNT(*) FILTER (WHERE cu."userId" IN (
							SELECT DISTINCT s2."userId" FROM "LearnStudyBucket" b2
							JOIN "LearnStudySession" s2 ON s2.id = b2."sessionId"
							WHERE s2."courseId" = ${course.id} AND b2.day < ${startDay}
						)) AS returning,
						COUNT(*) FILTER (WHERE cu.days >= 2) AS "multiDay"
					FROM current_users cu
				`,
				tx.$queryRaw<Array<{ count: bigint }>>`
					SELECT COUNT(DISTINCT s."userId") AS count
					FROM "LearnStudyBucket" b
					JOIN "LearnStudySession" s ON s.id = b."sessionId"
					JOIN "LearnSection" sec ON sec.id = b."sectionId"
					WHERE s."courseId" = ${course.id} AND b.day >= ${startDay} AND b.day <= ${endDay}
						AND sec.type = 'DISCUSSION'
				`,
				tx.$queryRaw<Array<{ firstTrackedAt: Date | null }>>`
					SELECT MIN("startedAt") AS "firstTrackedAt" FROM "LearnStudySession" WHERE "courseId" = ${course.id}
				`,
				tx.$queryRaw<
					Array<{ day: Date; seconds: bigint; learnerCount: bigint; sessionCount: bigint }>
				>`
					SELECT b."day" AS day, SUM(b."seconds") AS seconds,
						COUNT(DISTINCT s."userId") AS "learnerCount", COUNT(DISTINCT s.id) AS "sessionCount"
					FROM "LearnStudyBucket" b JOIN "LearnStudySession" s ON s."id" = b."sessionId"
					WHERE s."courseId" = ${course.id} AND b."day" >= ${startDay} AND b."day" <= ${endDay}
					GROUP BY b."day" ORDER BY b."day"
				`,
				tx.$queryRaw<
					Array<{ sectionId: string; title: string; seconds: bigint; learnerCount: bigint }>
				>`
					SELECT b."sectionId", COALESCE(sec."title", MAX(b."sectionTitle"), 'Mục đã lưu trữ') AS title,
						SUM(b."seconds") AS seconds, COUNT(DISTINCT s."userId") AS "learnerCount"
					FROM "LearnStudyBucket" b JOIN "LearnStudySession" s ON s."id" = b."sessionId"
					LEFT JOIN "LearnSection" sec ON sec."id" = b."sectionId"
					WHERE s."courseId" = ${course.id} AND b."day" >= ${startDay} AND b."day" <= ${endDay}
					GROUP BY b."sectionId", sec."title" ORDER BY SUM(b."seconds") DESC
				`,
				tx.$queryRaw<
					Array<{
						userId: string;
						seconds: bigint;
						lastActivityAt: Date;
						sessionCount: bigint;
						activeDays: bigint;
					}>
				>`
					SELECT s."userId", COALESCE(SUM(b."seconds"), 0) AS seconds, MAX(s."lastActivityAt") AS "lastActivityAt",
						COUNT(DISTINCT s."id") FILTER (
							WHERE (s."startedAt" >= ${startUtc} AND s."startedAt" < ${endExclusiveUtc}) OR b."id" IS NOT NULL
						) AS "sessionCount",
						COUNT(DISTINCT b."day") FILTER (WHERE b."seconds" > 0) AS "activeDays"
					FROM "LearnStudySession" s LEFT JOIN "LearnStudyBucket" b
						ON b."sessionId" = s."id" AND b."day" >= ${startDay} AND b."day" <= ${endDay}
					WHERE s."courseId" = ${course.id}
						AND ((s."startedAt" >= ${startUtc} AND s."startedAt" < ${endExclusiveUtc}) OR b."id" IS NOT NULL)
					GROUP BY s."userId"
					ORDER BY SUM(COALESCE(b."seconds", 0)) DESC, MAX(s."lastActivityAt") DESC, s."userId"
					LIMIT ${pageSize} OFFSET ${(page - 1) * pageSize}
				`,
				tx.learnStudySession.findMany({
					where: { courseId: course.id, startedAt: { gte: startUtc, lt: endExclusiveUtc } },
					select: { startedAt: true },
				}),
				tx.learnSectionProgress.findMany({
					where: { courseId: course.id },
					select: {
						userId: true,
						sectionId: true,
						completedAt: true,
						note: true,
						section: { select: { type: true } },
					},
				}),
				tx.learnStudySession.findMany({
					where: { courseId: course.id },
					distinct: ['userId'],
					select: { userId: true },
				}),
			]),
		{ isolationLevel: 'RepeatableRead' },
	);

	// Aggregate progress per user and per section in one fast linear pass.
	const completedByUser = new Map<string, number>();
	const completedInPeriodByUser = new Map<string, number>();
	const notesByUser = new Map<string, number>();
	const completedBySection = new Map<string, number>();
	const completedInPeriodBySection = new Map<string, number>();
	const notesBySection = new Map<string, number>();
	const allTrackedUsers = new Set<string>(allTimeSessionUsers.map((r) => r.userId));
	let completionsInPeriod = 0;
	let prevCompletionsInPeriod = 0;

	for (const row of allSectionProgress) {
		allTrackedUsers.add(row.userId);
		const isReading = row.section.type === 'READING';
		if (row.note.trim().length > 0) {
			notesByUser.set(row.userId, (notesByUser.get(row.userId) ?? 0) + 1);
			notesBySection.set(row.sectionId, (notesBySection.get(row.sectionId) ?? 0) + 1);
		}
		if (row.completedAt) {
			completedBySection.set(row.sectionId, (completedBySection.get(row.sectionId) ?? 0) + 1);
			const inPeriod = row.completedAt >= startUtc && row.completedAt < endExclusiveUtc;
			const inPrevPeriod = row.completedAt >= prevStartUtc && row.completedAt < prevEndExclusiveUtc;
			if (inPeriod) {
				completedInPeriodBySection.set(
					row.sectionId,
					(completedInPeriodBySection.get(row.sectionId) ?? 0) + 1,
				);
			}
			if (isReading) {
				completedByUser.set(row.userId, (completedByUser.get(row.userId) ?? 0) + 1);
				if (inPeriod) {
					completionsInPeriod += 1;
					completedInPeriodByUser.set(
						row.userId,
						(completedInPeriodByUser.get(row.userId) ?? 0) + 1,
					);
				} else if (inPrevPeriod) {
					prevCompletionsInPeriod += 1;
				}
			}
		}
	}

	let sectionCount = 0;
	let discussionSectionCount = 0;
	const bucketBySection = new Map(
		sections.map((r) => [
			r.sectionId,
			{ seconds: Number(r.seconds), learners: Number(r.learnerCount) },
		]),
	);
	const curriculum: LearnCurriculumSectionRow[] = [];
	course.lessons.forEach((lesson, lessonIndex) => {
		for (const sec of lesson.sections) {
			const type = sec.type === 'DISCUSSION' ? 'DISCUSSION' : 'READING';
			if (type === 'READING') sectionCount += 1;
			else discussionSectionCount += 1;
			const stats = bucketBySection.get(sec.id) ?? { seconds: 0, learners: 0 };
			const avgSeconds = stats.learners ? Math.round(stats.seconds / stats.learners) : 0;
			curriculum.push({
				sectionId: sec.id,
				lessonId: lesson.id,
				lessonTitle: lesson.title,
				lessonIndex,
				title: sec.title,
				type,
				estimatedMinutes: sec.estimatedMinutes,
				learners: stats.learners,
				seconds: stats.seconds,
				avgSeconds,
				completedCount: completedBySection.get(sec.id) ?? 0,
				completedInPeriod: completedInPeriodBySection.get(sec.id) ?? 0,
				notesCount: notesBySection.get(sec.id) ?? 0,
				pace: classifySectionPace(stats.learners, avgSeconds, sec.estimatedMinutes),
			});
		}
	});

	const progressDistribution = {
		notStarted: 0,
		early: 0,
		midway: 0,
		completed: 0,
		totalTrackedLearners: allTrackedUsers.size,
	};
	for (const uid of allTrackedUsers) {
		const done = completedByUser.get(uid) ?? 0;
		const pct = sectionCount > 0 ? Math.min(100, Math.round((done / sectionCount) * 100)) : 0;
		if (pct >= 100 && sectionCount > 0) progressDistribution.completed += 1;
		else if (pct >= 40) progressDistribution.midway += 1;
		else if (pct > 0) progressDistribution.early += 1;
		else progressDistribution.notStarted += 1;
	}

	const totalSeconds = daily.reduce((sum, row) => sum + Number(row.seconds), 0);
	const activeLearnerCount = Number(activeUsers[0]?.count ?? BigInt(0));
	const mongoIds = learners.map((row) => row.userId).filter((id) => /^[a-f\d]{24}$/i.test(id));
	const usersById = new Map<string, { name?: string; email?: string }>();
	if (mongoIds.length) {
		await dbConnect();
		const users = await User.find({ _id: { $in: mongoIds } })
			.select('_id name email')
			.lean();
		for (const user of users)
			usersById.set(String(user._id), { name: user.name, email: user.email });
	}

	const nowMs = Date.now();
	const mappedLearners = learners.map((row) => {
		const seconds = Number(row.seconds);
		const completedSections = completedByUser.get(row.userId) ?? 0;
		const progressPercent = sectionCount
			? Math.min(100, Math.round((completedSections / sectionCount) * 100))
			: 0;
		const isDone = sectionCount > 0 && completedSections >= sectionCount;
		let status: LearnLearnerStatus = 'active';
		if (isDone) status = 'completed';
		else if (seconds === 0 && completedSections === 0) status = 'browse_only';
		else if (nowMs - row.lastActivityAt.getTime() > DORMANT_MS) status = 'dormant';
		return {
			userId: row.userId,
			name: usersById.get(row.userId)?.name ?? 'Tài khoản không còn trong hệ thống',
			email: usersById.get(row.userId)?.email ?? '',
			seconds,
			lastActivityAt: row.lastActivityAt.toISOString(),
			sessions: Number(row.sessionCount),
			activeDays: Number(row.activeDays),
			completedSections,
			completedInPeriod: completedInPeriodByUser.get(row.userId) ?? 0,
			notesCount: notesByUser.get(row.userId) ?? 0,
			sectionCount,
			progressPercent,
			status,
		};
	});

	const rhythm: AnalyticsRhythm = buildRhythmFromDates(
		sessionTimestamps.map((row) => row.startedAt),
	);

	return {
		course: { id: course.id, slug: course.slug, title: course.title },
		range: {
			startIso: range.startIso,
			endIso: range.endIso,
			spanDays: range.spanDays,
			presetDays: range.presetDays,
			prevStartIso: range.prevStartIso,
			prevEndIso: range.prevEndIso,
		},
		page,
		totalPages: Math.max(1, Math.ceil(Number(visits[0]?.learnerCount ?? BigInt(0)) / pageSize)),
		days: spanDays,
		totals: {
			visitors: Number(visits[0]?.learnerCount ?? BigInt(0)),
			visits: Number(visits[0]?.visitCount ?? BigInt(0)),
			activeLearners: activeLearnerCount,
			totalSeconds,
			averageSecondsPerActiveLearner: activeLearnerCount
				? Math.round(totalSeconds / activeLearnerCount)
				: 0,
			returningLearners: Number(retentionRows[0]?.returning ?? BigInt(0)),
			multiDayLearners: Number(retentionRows[0]?.multiDay ?? BigInt(0)),
			completionsInPeriod,
			completedCourseLearners: progressDistribution.completed,
			discussionLearners: Number(discussionUsers[0]?.count ?? BigInt(0)),
			notesLearners: notesByUser.size,
			sectionCount,
			discussionSectionCount,
		},
		previousTotals: {
			visitors: Number(prevVisits[0]?.learnerCount ?? BigInt(0)),
			visits: Number(prevVisits[0]?.visitCount ?? BigInt(0)),
			activeLearners: Number(prevActiveUsers[0]?.count ?? BigInt(0)),
			totalSeconds: Number(prevActiveUsers[0]?.seconds ?? BigInt(0)),
			completionsInPeriod: prevCompletionsInPeriod,
		},
		progressDistribution,
		rhythm,
		daily: fillStudyDays(
			startDay,
			spanDays,
			daily.map((row) => ({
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
		sections: sections.map((row) => ({
			sectionId: row.sectionId,
			title: row.title,
			seconds: Number(row.seconds),
			learners: Number(row.learnerCount),
		})),
		curriculum,
		learners: mappedLearners,
		trackingSince: firstTracked[0]?.firstTrackedAt?.toISOString() ?? null,
	};
}
