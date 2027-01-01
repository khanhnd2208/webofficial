import 'server-only';

import type { BookingAppointment, BookingSchedule, Prisma } from '@prisma/client';

import { AppError } from '@/lib/appError';
import { prisma } from '@/lib/prisma';

import type { Span } from '../domain/rules';
import type {
	BookingMode,
	BookingState,
	BookingStatus,
	ClosedBy,
	GuestBooking,
	TimeRange,
} from '../types';

export type Tx = Prisma.TransactionClient;
/** Tests pass their own; it is read after the lock, so waiting for it cannot stretch a deadline. */
export type Clock = () => number;

export const SCHEDULE_ID = 'main';
export const WRITE_TX = { maxWait: 5_000, timeout: 10_000 } as const;

export function notOpen(): AppError {
	return new AppError('Lịch hẹn chưa mở.', 409, 'NOT_OPEN');
}

export function staleVersion(): AppError {
	return new AppError(
		'Lịch hẹn này vừa thay đổi. Bạn xem lại rồi thao tác tiếp nhé.',
		409,
		'STALE_VERSION',
	);
}

/**
 * Runs a write alone: every change to the book first locks its one schedule row, so two people
 * can never act on the same picture of the calendar.
 */
export async function withLockedSchedule<T>(
	work: (tx: Tx, schedule: BookingSchedule, now: number) => Promise<T>,
	clock: Clock = Date.now,
): Promise<T> {
	return prisma.$transaction(async (tx) => {
		await tx.$queryRaw`SELECT "id" FROM "BookingSchedule" WHERE "id" = ${SCHEDULE_ID} FOR UPDATE`;
		const schedule = await tx.bookingSchedule.findUnique({ where: { id: SCHEDULE_ID } });
		if (!schedule) throw notOpen();
		return work(tx, schedule, clock());
	}, WRITE_TX);
}

export function toSpan(range: { startAt: Date; endAt: Date }): Span {
	return { start: range.startAt.getTime(), end: range.endAt.getTime() };
}

export function toDates(span: Span): { startAt: Date; endAt: Date } {
	return { startAt: new Date(span.start), endAt: new Date(span.end) };
}

/** Free time and approved appointments that touch a stretch of time. */
export async function loadCalendar(
	db: Tx | typeof prisma,
	within: Span,
	exceptAppointmentId?: string,
): Promise<{ windows: Span[]; busy: Span[] }> {
	const touching = {
		startAt: { lt: new Date(within.end) },
		endAt: { gt: new Date(within.start) },
	};
	const select = { startAt: true, endAt: true } as const;
	const windows = await db.bookingWindow.findMany({ where: touching, select });
	const busy = await db.bookingAppointment.findMany({
		where: {
			...touching,
			status: 'CONFIRMED',
			...(exceptAppointmentId ? { id: { not: exceptAppointmentId } } : {}),
		},
		select,
	});
	return {
		windows: windows.map(toSpan),
		busy: [...busy, ...(await db.bookingBusy.findMany({ where: touching, select }))].map(toSpan),
	};
}

/** Still holds the guest's one place: a request that can be answered, or a meeting not yet over. */
export function activeWhere(now: number): Prisma.BookingAppointmentWhereInput {
	const at = new Date(now);
	return {
		OR: [
			{ status: 'PENDING', startAt: { gt: at } },
			{ status: 'CONFIRMED', endAt: { gt: at } },
		],
	};
}

export function stateOf(
	row: Pick<BookingAppointment, 'status' | 'startAt' | 'endAt'>,
	now: number,
) {
	const status = row.status as BookingStatus;
	if (status === 'PENDING' && row.startAt.getTime() <= now) return 'EXPIRED' as const;
	if (status === 'CONFIRMED' && row.endAt.getTime() <= now) return 'DONE' as const;
	return status satisfies BookingState;
}

export function toRange(range: { startAt: Date; endAt: Date }): TimeRange {
	return { startAt: range.startAt.toISOString(), endAt: range.endAt.toISOString() };
}

/** A new time asked for, as long as it can still be agreed to. */
export function proposalOf(
	row: Pick<BookingAppointment, 'status' | 'startAt' | 'proposedStartAt' | 'proposedEndAt'>,
	now: number,
): { startAt: Date; endAt: Date } | null {
	if (row.status !== 'CONFIRMED' || !row.proposedStartAt || !row.proposedEndAt) return null;
	if (row.startAt.getTime() <= now || row.proposedStartAt.getTime() <= now) return null;
	return { startAt: row.proposedStartAt, endAt: row.proposedEndAt };
}

export function toGuestBooking(row: BookingAppointment, now: number): GuestBooking {
	const proposal = proposalOf(row, now);
	return {
		id: row.id,
		version: row.version,
		state: stateOf(row, now),
		mode: row.mode as BookingMode,
		suggestedPlace: row.suggestedPlace,
		note: row.note,
		place: row.status === 'CONFIRMED' ? row.place : null,
		...toRange(row),
		proposed: proposal ? toRange(proposal) : null,
		closedBy: row.closedBy as ClosedBy | null,
		closeMessage: row.closeMessage,
	};
}
