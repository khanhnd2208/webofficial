import type { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { AppError } from '@/lib/appError';

const MAX_ATTEMPTS = 5;

/**
 * Reads, capacity checks and writes must share a serializable snapshot.
 *
 * PostgreSQL also cancels such a transaction when another class is saved at the same moment, so it
 * runs again on fresh data before anyone is told the list changed. `work` must only write through `tx`.
 */
export async function groupTransaction<T>(work: (tx: Prisma.TransactionClient) => Promise<T>) {
	for (let attempt = 1; ; attempt += 1) {
		try {
			return await prisma.$transaction(work, { isolationLevel: 'Serializable' });
		} catch (error) {
			if ((error as { code?: string } | null)?.code !== 'P2034') throw error;
			if (attempt >= MAX_ATTEMPTS) {
				throw new AppError('Danh sách vừa thay đổi. Hãy tải lại rồi thử lại.', 409, 'STALE_BOARD');
			}
			// Random, so that two writers do not meet again on the next try.
			await new Promise((resolve) => setTimeout(resolve, Math.random() * 25 * attempt));
		}
	}
}

/** Called inside the enrollment update transaction, even when the UI is disabled. */
export async function removeEnrollmentGroup(tx: Prisma.TransactionClient, enrollmentId: string) {
	const assignment = await tx.teachingGroupAssignment.findUnique({
		where: { enrollmentId },
		include: { group: true },
	});
	if (!assignment) return;
	await tx.teachingGroupAssignment.delete({ where: { enrollmentId } });
	await tx.teachingGroupBoard.update({
		where: { id: assignment.boardId },
		data: { version: { increment: 1 } },
	});
	await tx.teachingGroupAudit.create({
		data: {
			boardId: assignment.boardId,
			actor: 'SYSTEM',
			action: 'REMOVE',
			enrollmentId,
			fromGroupOrder: assignment.group.displayOrder,
			metadata: { reason: 'enrollment_tutorial_or_status_change' },
		},
	});
}
