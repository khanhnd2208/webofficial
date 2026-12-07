import { z } from 'zod';

import { prisma } from '@/lib/prisma';

import type { RecallLetterOpenStats } from './types';

export const recallLetterOpenSchema = z
	.object({
		letterIds: z.array(z.string().min(1).max(64)).min(1).max(20),
		/** Public slug of the class page the envelope sits on; absent on the course page. */
		classSlug: z.string().min(1).max(200).optional(),
		/** True for letters this browser read before opens were counted. */
		before: z.boolean(),
	})
	.strict();

export type RecallLetterOpenInput = z.infer<typeof recallLetterOpenSchema>;

/**
 * Records the first open of each letter by one anonymous browser. Later opens
 * of the same letter change nothing, so the first report (and its flag) wins.
 */
export async function recordRecallLetterOpens(visitorId: string, input: RecallLetterOpenInput) {
	const letters = await prisma.recallLetter.findMany({
		where: { id: { in: [...new Set(input.letterIds)] }, status: 'PUBLISHED' },
		select: { id: true, courseId: true },
	});
	if (!letters.length) return { recorded: 0 };
	const cls = input.classSlug
		? await prisma.teachingClass.findFirst({
				where: { publicSlug: input.classSlug, status: 'ACTIVE', attendanceVisible: true },
				select: { id: true, courseId: true },
			})
		: null;
	const { count } = await prisma.recallLetterOpen.createMany({
		data: letters.map((letter) => ({
			letterId: letter.id,
			visitorId,
			classId: cls && cls.courseId === letter.courseId ? cls.id : '',
			beforeTracking: input.before,
		})),
		skipDuplicates: true,
	});
	return { recorded: count };
}

export function emptyRecallLetterOpenStats(): RecallLetterOpenStats {
	return { total: 0, beforeTracking: 0, byClass: [] };
}

/** First-open counts for each letter of a course (or one letter), split by class page. */
export async function getRecallLetterOpenStats(scope: { courseId: string } | { letterId: string }) {
	const rows = await prisma.recallLetterOpen.groupBy({
		by: ['letterId', 'classId', 'beforeTracking'],
		where:
			'letterId' in scope ? { letterId: scope.letterId } : { letter: { courseId: scope.courseId } },
		_count: { _all: true },
	});
	const stats = new Map<string, RecallLetterOpenStats>();
	for (const row of rows) {
		const entry = stats.get(row.letterId) ?? emptyRecallLetterOpenStats();
		const count = row._count._all;
		entry.total += count;
		if (row.beforeTracking) entry.beforeTracking += count;
		const slot = entry.byClass.find((item) => item.classId === row.classId);
		if (slot) slot.count += count;
		else entry.byClass.push({ classId: row.classId, count });
		stats.set(row.letterId, entry);
	}
	return stats;
}
