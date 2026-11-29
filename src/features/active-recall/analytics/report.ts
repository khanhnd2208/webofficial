import { Prisma } from '@prisma/client';
import { analyticsPeriodBounds, buildRhythmFromDates } from '@/components/admin/analytics/format';
import { AppError } from '@/lib/appError';
import { auth } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import type {
	RecallArenaSummary,
	RecallClassRow,
	RecallCourseRow,
	RecallDeckRow,
	RecallHistoryRow,
	RecallMetrics,
	RecallReport,
	RecallReportFilters,
	RecallVisitorRow,
} from './contracts';
import { RECALL_REPORT_PAGE_SIZE } from './contracts';
import { recallDay, recallDays } from './time';

const metrics = Prisma.sql`
	COALESCE(SUM(opens),0)::int AS opens,
	COUNT(DISTINCT "visitorId")::int AS visitors,
	COUNT(DISTINCT "visitorId") FILTER (WHERE interactions > 0)::int AS learners,
	COUNT(DISTINCT "sessionId") FILTER (WHERE interactions > 0)::int AS sessions,
	COALESCE(SUM("activeSeconds"),0)::int AS seconds,
	COALESCE(SUM("answerReveals"),0)::int AS reveals,
	COALESCE(SUM(interactions),0)::int AS interactions`;

const EMPTY_METRICS: RecallMetrics = {
	opens: 0,
	visitors: 0,
	learners: 0,
	sessions: 0,
	seconds: 0,
	reveals: 0,
	interactions: 0,
};

function source(filters: RecallReportFilters, range?: { start: string; end: string } | null) {
	const classFilter =
		filters.class === 'direct'
			? Prisma.sql`AND v."classId" = ''`
			: filters.class
				? Prisma.sql`AND v."classId" = ${filters.class}`
				: Prisma.empty;
	return Prisma.sql`
		SELECT b.*, v."deckId", v."deckTitle", v."courseId", v."courseName", v."classId", v."className",
			v."sessionId", s."visitorId", p."publicId", p."firstSeenAt", p."lastSeenAt",
			s."startedAt", s."lastActivityAt"
		FROM "RecallStudyBucket" b
		JOIN "RecallStudyVisit" v ON v.id = b."visitId"
		JOIN "RecallStudySession" s ON s.id = v."sessionId"
		JOIN "RecallVisitor" p ON p.id = s."visitorId"
		WHERE TRUE
		${range ? Prisma.sql`AND b.day >= ${new Date(range.start)} AND b.day <= ${new Date(range.end)}` : Prisma.empty}
		${filters.course ? Prisma.sql`AND v."courseId" = ${filters.course}` : Prisma.empty}
		${classFilter}
		${filters.deck ? Prisma.sql`AND v."deckId" = ${filters.deck}` : Prisma.empty}`;
}

const visitorSelect = Prisma.sql`"publicId", MAX("firstSeenAt") AS "firstSeenAt", MAX("lastSeenAt") AS "lastSeenAt",
	COUNT(DISTINCT day) FILTER (WHERE interactions > 0)::int AS days,
	COUNT(DISTINCT "sessionId") FILTER (WHERE interactions > 0)::int AS sessions,
	COALESCE(SUM("activeSeconds"),0)::int AS seconds,
	COALESCE(SUM("answerReveals"),0)::int AS reveals,
	COUNT(DISTINCT "deckId")::int AS "deckCount"`;

type VisitorDb = Omit<RecallVisitorRow, 'firstSeenAt' | 'lastSeenAt' | 'engaged'> & {
	firstSeenAt: Date;
	lastSeenAt: Date;
};

function mapVisitor(row: VisitorDb): RecallVisitorRow {
	return {
		...row,
		firstSeenAt: row.firstSeenAt.toISOString(),
		lastSeenAt: row.lastSeenAt.toISOString(),
		engaged: row.sessions > 0,
	};
}

/** The service itself enforces admin access, including direct server-page calls. */
export async function getRecallReport(filters: RecallReportFilters): Promise<RecallReport> {
	if ((await auth())?.user?.role !== 'admin')
		throw new AppError('Không có quyền xem thống kê', 403);

	const prevBounds = analyticsPeriodBounds(filters.start, filters.end);
	const previousRange = { start: prevBounds.prevStartIso, end: prevBounds.prevEndIso };

	return prisma.$transaction(
		async (tx) => {
			const scoped = source(filters, { start: filters.start, end: filters.end });
			const prevScoped = source(filters, previousRange);
			const all = source(filters, null);

			const [
				totalsRows,
				prevTotalsRows,
				multiDayRows,
				daily,
				deckStatsRows,
				classStatsRows,
				courseStatsRows,
				sessionStartRows,
				count,
				visitors,
				history,
				historyCount,
				selected,
				publishedDecks,
				activeClasses,
				allCourses,
				arenaRows,
				courseOptions,
				classOptions,
				deckOptions,
			] = await Promise.all([
				tx.$queryRaw<(RecallMetrics & { returning: number })[]>(Prisma.sql`
					WITH scoped AS (${scoped}), prior AS (${all})
					SELECT ${metrics}, COUNT(DISTINCT "visitorId") FILTER (WHERE interactions > 0 AND
						"visitorId" IN (SELECT "visitorId" FROM prior WHERE day < ${new Date(filters.start)} AND interactions > 0))::int AS returning
					FROM scoped`),
				tx.$queryRaw<RecallMetrics[]>(Prisma.sql`
					WITH scoped AS (${prevScoped}) SELECT ${metrics} FROM scoped`),
				tx.$queryRaw<{ oneDay: number; twoToThreeDays: number; fourPlusDays: number }[]>(Prisma.sql`
					WITH scoped AS (${scoped}),
					per_visitor AS (
						SELECT "visitorId", COUNT(DISTINCT day) FILTER (WHERE interactions > 0)::int AS active_days
						FROM scoped GROUP BY "visitorId"
					)
					SELECT
						COUNT(*) FILTER (WHERE active_days = 1)::int AS "oneDay",
						COUNT(*) FILTER (WHERE active_days BETWEEN 2 AND 3)::int AS "twoToThreeDays",
						COUNT(*) FILTER (WHERE active_days >= 4)::int AS "fourPlusDays"
					FROM per_visitor`),
				tx.$queryRaw<(RecallMetrics & { day: Date })[]>(Prisma.sql`
					WITH scoped AS (${scoped}) SELECT day, ${metrics} FROM scoped GROUP BY day ORDER BY day`),
				tx.$queryRaw<
					(RecallMetrics & {
						deckId: string;
						title: string;
						courseId: string;
						courseName: string;
					})[]
				>(Prisma.sql`
					WITH scoped AS (${scoped}) SELECT "deckId",
						(ARRAY_AGG("deckTitle" ORDER BY day DESC))[1] AS title,
						(ARRAY_AGG("courseId" ORDER BY day DESC))[1] AS "courseId",
						(ARRAY_AGG("courseName" ORDER BY day DESC))[1] AS "courseName",
						${metrics}
					FROM scoped GROUP BY "deckId" ORDER BY sessions DESC, opens DESC, "deckId"`),
				tx.$queryRaw<
					(RecallMetrics & {
						classId: string;
						className: string;
						courseId: string;
						courseName: string;
					})[]
				>(Prisma.sql`
					WITH scoped AS (${scoped}) SELECT "classId",
						(ARRAY_AGG(CASE WHEN "classId" = '' THEN 'Không qua link lớp' ELSE "className" END ORDER BY day DESC))[1] AS "className",
						(ARRAY_AGG("courseId" ORDER BY day DESC))[1] AS "courseId",
						(ARRAY_AGG("courseName" ORDER BY day DESC))[1] AS "courseName",
						${metrics}
					FROM scoped GROUP BY "classId" ORDER BY learners DESC, opens DESC, "classId"`),
				tx.$queryRaw<(RecallMetrics & { courseId: string; courseName: string })[]>(Prisma.sql`
					WITH scoped AS (${scoped}) SELECT "courseId",
						(ARRAY_AGG("courseName" ORDER BY day DESC))[1] AS "courseName",
						${metrics}
					FROM scoped GROUP BY "courseId" ORDER BY learners DESC, opens DESC, "courseId"`),
				tx.$queryRaw<{ startedAt: Date }[]>(Prisma.sql`
					WITH scoped AS (${scoped})
					SELECT DISTINCT "sessionId", "startedAt" FROM scoped WHERE interactions > 0`),
				tx.$queryRaw<{ count: number }[]>(Prisma.sql`
					WITH scoped AS (${scoped}) SELECT COUNT(DISTINCT "visitorId")::int AS count FROM scoped`),
				tx.$queryRaw<VisitorDb[]>(Prisma.sql`
					WITH scoped AS (${scoped}) SELECT ${visitorSelect} FROM scoped GROUP BY "publicId"
					ORDER BY "lastSeenAt" DESC, "publicId" LIMIT ${RECALL_REPORT_PAGE_SIZE} OFFSET ${(filters.page - 1) * RECALL_REPORT_PAGE_SIZE}`),
				filters.visitor
					? tx.$queryRaw<
							(Omit<RecallHistoryRow, 'startedAt' | 'lastActivityAt'> & {
								startedAt: Date;
								lastActivityAt: Date;
							})[]
						>(Prisma.sql`
						WITH scoped AS (${scoped}) SELECT "sessionId", MAX("startedAt") AS "startedAt",
							MAX("lastActivityAt") AS "lastActivityAt", BOOL_OR(interactions > 0) AS engaged,
							COALESCE(SUM("activeSeconds"),0)::int AS seconds, ARRAY_AGG(DISTINCT "deckTitle") AS decks,
							ARRAY_AGG(DISTINCT CASE WHEN "classId" = '' THEN 'Không qua link lớp' ELSE "className" END) AS classes
						FROM scoped WHERE "publicId" = ${filters.visitor} GROUP BY "sessionId"
						ORDER BY "startedAt" DESC, "sessionId" LIMIT ${RECALL_REPORT_PAGE_SIZE} OFFSET ${(filters.historyPage - 1) * RECALL_REPORT_PAGE_SIZE}`)
					: Promise.resolve([]),
				filters.visitor
					? tx.$queryRaw<{ count: number }[]>(Prisma.sql`
						WITH scoped AS (${scoped}) SELECT COUNT(DISTINCT "sessionId")::int AS count FROM scoped WHERE "publicId" = ${filters.visitor}`)
					: Promise.resolve([{ count: 0 }]),
				filters.visitor
					? tx.$queryRaw<VisitorDb[]>(Prisma.sql`
						WITH scoped AS (${scoped}) SELECT ${visitorSelect} FROM scoped WHERE "publicId" = ${filters.visitor} GROUP BY "publicId"`)
					: Promise.resolve([]),
				tx.activeRecallDeck.findMany({
					where: {
						status: 'PUBLISHED',
						...(filters.course ? { courseId: filters.course } : {}),
						...(filters.deck ? { id: filters.deck } : {}),
						...(filters.class && filters.class !== 'direct'
							? { classLinks: { some: { classId: filters.class, enabled: true } } }
							: {}),
					},
					select: {
						id: true,
						title: true,
						courseId: true,
						course: { select: { courseName: true } },
						_count: { select: { cards: true } },
					},
					orderBy: [{ position: 'asc' }, { title: 'asc' }],
				}),
				tx.teachingClass.findMany({
					where: {
						status: 'ACTIVE',
						course: { status: 'ACTIVE' },
						...(filters.course ? { courseId: filters.course } : {}),
						...(filters.class && filters.class !== 'direct' ? { id: filters.class } : {}),
					},
					select: {
						id: true,
						courseId: true,
						courseName: true,
						publicTitle: true,
						classCode: true,
						groupNo: true,
						term: true,
						_count: { select: { enrollments: { where: { status: 'ACTIVE' } } } },
					},
					orderBy: [{ updatedAt: 'desc' }],
				}),
				tx.teachingCourse.findMany({
					where: {
						status: 'ACTIVE',
						...(filters.course ? { id: filters.course } : {}),
					},
					select: {
						id: true,
						courseName: true,
						_count: { select: { decks: { where: { status: 'PUBLISHED' } } } },
					},
					orderBy: [{ courseName: 'asc' }],
				}),
				tx.teachingArenaTurn.findMany({
					where: {
						playedOn: { gte: new Date(filters.start), lte: new Date(filters.end) },
						...(filters.course ? { courseId: filters.course } : {}),
						...(filters.deck ? { card: { deckId: filters.deck } } : {}),
					},
					select: {
						playedOn: true,
						cardId: true,
						question: true,
						result: true,
						award: true,
						course: { select: { courseName: true } },
						card: {
							select: {
								deckId: true,
								deck: { select: { title: true } },
							},
						},
					},
				}),
				tx.$queryRaw<{ id: string; name: string }[]>(Prisma.sql`
					SELECT DISTINCT ON (id) id, name FROM (
						SELECT id, "courseName" AS name, 0 AS priority FROM "TeachingCourse"
						UNION ALL SELECT "courseId", "courseName", 1 FROM "RecallStudyVisit"
					) options ORDER BY id, priority, name`),
				tx.$queryRaw<{ id: string; name: string; courseId: string }[]>(Prisma.sql`
					SELECT DISTINCT ON (id) id, name, "courseId" FROM (
						SELECT id,
							CASE
								WHEN "publicTitle" <> '' THEN COALESCE(NULLIF("classCode", ''), "groupNo") || ' · ' || "publicTitle" || ' (' || term || ')'
								ELSE COALESCE(NULLIF("classCode", ''), "groupNo") || ' · ' || term
							END AS name,
							"courseId", 0 AS priority
						FROM "TeachingClass"
						UNION ALL SELECT "classId", "className", "courseId", 1 FROM "RecallStudyVisit" WHERE "classId" <> ''
					) options ORDER BY id, priority, name`),
				tx.$queryRaw<{ id: string; name: string; courseId: string }[]>(Prisma.sql`
					SELECT DISTINCT ON (id) id, name, "courseId" FROM (
						SELECT id, title AS name, "courseId", 0 AS priority FROM "ActiveRecallDeck"
						UNION ALL SELECT "deckId", "deckTitle", "courseId", 1 FROM "RecallStudyVisit"
					) options ORDER BY id, priority, name`),
			]);

			const totals = totalsRows[0] ?? { ...EMPTY_METRICS, returning: 0 };
			const previousTotals = prevTotalsRows[0] ?? EMPTY_METRICS;
			const frequency = multiDayRows[0] ?? { oneDay: 0, twoToThreeDays: 0, fourPlusDays: 0 };
			const multiDayLearners = frequency.twoToThreeDays + frequency.fourPlusDays;

			// Merge deck stats with published decks so 0-activity decks stay visible.
			const deckCardCounts = new Map(publishedDecks.map((d) => [d.id, d._count.cards]));
			const deckStatsById = new Map(deckStatsRows.map((d) => [d.deckId, d]));
			const decks: RecallDeckRow[] = deckStatsRows.map((row) => ({
				...row,
				cardCount: deckCardCounts.get(row.deckId) ?? 0,
				isUnused: row.opens === 0,
			}));
			for (const pub of publishedDecks) {
				if (!deckStatsById.has(pub.id)) {
					decks.push({
						...EMPTY_METRICS,
						deckId: pub.id,
						title: pub.title,
						courseId: pub.courseId,
						courseName: pub.course.courseName,
						cardCount: pub._count.cards,
						isUnused: true,
					});
				}
			}

			// Merge class stats with active classes (including roster size) and direct traffic.
			const rosterByClassId = new Map(
				activeClasses.map((cls) => [
					cls.id,
					{
						name: cls.publicTitle || `${cls.classCode || cls.groupNo} · ${cls.term}`,
						courseId: cls.courseId,
						courseName: cls.courseName,
						studentCount: cls._count.enrollments,
					},
				]),
			);
			const seenClassIds = new Set<string>();
			const classes: RecallClassRow[] = classStatsRows.map((row) => {
				seenClassIds.add(row.classId);
				const isDirect = row.classId === '';
				const roster = rosterByClassId.get(row.classId);
				return {
					...row,
					className: isDirect ? 'Không qua link lớp' : (roster?.name ?? row.className),
					studentCount: isDirect ? null : (roster?.studentCount ?? null),
					isDirect,
				};
			});
			if (filters.class !== 'direct') {
				for (const cls of activeClasses) {
					if (seenClassIds.has(cls.id)) continue;
					const meta = rosterByClassId.get(cls.id)!;
					classes.push({
						...EMPTY_METRICS,
						classId: cls.id,
						className: meta.name,
						courseId: meta.courseId,
						courseName: meta.courseName,
						studentCount: meta.studentCount,
						isDirect: false,
					});
				}
			}

			// Merge course stats with active courses.
			const deckCountByCourse = new Map(allCourses.map((c) => [c.id, c._count.decks]));
			const seenCourseIds = new Set<string>();
			const courses: RecallCourseRow[] = courseStatsRows.map((row) => {
				seenCourseIds.add(row.courseId);
				return {
					...row,
					deckCount: deckCountByCourse.get(row.courseId) ?? 0,
				};
			});
			for (const c of allCourses) {
				if (seenCourseIds.has(c.id)) continue;
				courses.push({
					...EMPTY_METRICS,
					courseId: c.id,
					courseName: c.courseName,
					deckCount: c._count.decks,
				});
			}

			// Aggregate Recall Arena turns & top hardest cards.
			const arenaDays = new Set<string>();
			let passCount = 0;
			let failCount = 0;
			let skipCount = 0;
			let awardSum = 0;
			let awardCount = 0;
			const cardBuckets = new Map<
				string,
				{
					cardId: string | null;
					question: string;
					deckId: string | null;
					deckTitle: string;
					courseName: string;
					totalTurns: number;
					passCount: number;
					failCount: number;
					skipCount: number;
				}
			>();
			for (const turn of arenaRows) {
				arenaDays.add(turn.playedOn.toISOString().slice(0, 10));
				if (turn.result === 'PASS') passCount += 1;
				else if (turn.result === 'FAIL') failCount += 1;
				else skipCount += 1;
				if (turn.award !== null) {
					awardSum += Number(turn.award.toString());
					awardCount += 1;
				}
				const qText = turn.question.trim();
				if (!turn.cardId && !qText) continue;
				const key = turn.cardId ?? `q:${qText}`;
				const entry = cardBuckets.get(key) ?? {
					cardId: turn.cardId,
					question: qText || 'Câu hỏi đã xóa',
					deckId: turn.card?.deckId ?? null,
					deckTitle: turn.card?.deck.title ?? '',
					courseName: turn.course.courseName,
					totalTurns: 0,
					passCount: 0,
					failCount: 0,
					skipCount: 0,
				};
				entry.totalTurns += 1;
				if (turn.result === 'PASS') entry.passCount += 1;
				else if (turn.result === 'FAIL') entry.failCount += 1;
				else entry.skipCount += 1;
				cardBuckets.set(key, entry);
			}
			const arena: RecallArenaSummary = {
				daysPlayed: arenaDays.size,
				totalTurns: arenaRows.length,
				passCount,
				failCount,
				skipCount,
				avgAward: awardCount ? Math.round((awardSum / awardCount) * 100) / 100 : null,
				hardCards: [...cardBuckets.values()]
					.map((entry) => {
						const deckStat = entry.deckId ? deckStatsById.get(entry.deckId) : undefined;
						return {
							...entry,
							failRate: entry.totalTurns
								? Math.round((entry.failCount / entry.totalTurns) * 100)
								: 0,
							selfStudyOpens: deckStat?.opens ?? 0,
							selfStudyReveals: deckStat?.reveals ?? 0,
						};
					})
					.sort(
						(a, b) =>
							b.failCount - a.failCount || b.failRate - a.failRate || b.totalTurns - a.totalTurns,
					)
					.slice(0, 15),
			};

			const byDay = new Map(daily.map((row) => [row.day.toISOString().slice(0, 10), row]));

			return {
				today: recallDay(new Date()),
				filters,
				previousRange,
				totals: {
					...totals,
					multiDayLearners,
					sessionsPerLearner: totals.learners ? totals.sessions / totals.learners : 0,
					avgSecondsPerLearner: totals.learners ? Math.round(totals.seconds / totals.learners) : 0,
					avgSecondsPerSession: totals.sessions ? Math.round(totals.seconds / totals.sessions) : 0,
					avgRevealsPerSession: totals.sessions ? totals.reveals / totals.sessions : 0,
				},
				previousTotals,
				daily: recallDays(filters.start, filters.end).map((day) => ({
					...EMPTY_METRICS,
					...byDay.get(day),
					day,
				})),
				decks,
				classes,
				courses,
				frequency,
				rhythm: buildRhythmFromDates(sessionStartRows.map((row) => row.startedAt)),
				arena,
				visitors: visitors.map(mapVisitor),
				visitorCount: count[0]?.count ?? 0,
				history: history.map((row) => ({
					...row,
					startedAt: row.startedAt.toISOString(),
					lastActivityAt: row.lastActivityAt.toISOString(),
				})),
				historyCount: historyCount[0]?.count ?? 0,
				selectedVisitor: selected[0] ? mapVisitor(selected[0]) : null,
				options: { courses: courseOptions, classes: classOptions, decks: deckOptions },
			};
		},
		{ isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
	);
}
