import 'server-only';

import { createHash } from 'node:crypto';

import type { BookingAppointment } from '@prisma/client';

import { AppError } from '@/lib/appError';
import { prisma } from '@/lib/prisma';

import {
	bookableSpan,
	freeSlots,
	rangeProblem,
	type RangeProblem,
	type Span,
} from '../domain/rules';
import { dayKey } from '../domain/time';
import type { GuestChangeInput, RequestInput } from '../schemas';
import type { Availability, GuestBooking, GuestBookings } from '../types';
import { recordNotice } from './mailQueue';
import {
	activeWhere,
	loadCalendar,
	SCHEDULE_ID,
	staleVersion,
	toDates,
	toGuestBooking,
	toSpan,
	withLockedSchedule,
	type Clock,
	type Tx,
} from './store';

const PAST_LIMIT = 20;

export interface Guest {
	id: string;
	email: string;
	name: string;
}

const RANGE_ERRORS: Record<RangeProblem, [message: string, status: number, code: string]> = {
	INVALID: ['Khung giờ không hợp lệ', 400, 'INVALID_RANGE'],
	TOO_SOON: ['Giờ này đã quá gần. Bạn chọn giờ khác nhé.', 409, 'TOO_SOON'],
	TOO_FAR: ['Giờ này xa quá, chưa đặt được. Bạn chọn giờ khác nhé.', 409, 'TOO_FAR'],
	TAKEN: ['Giờ này không còn trống. Bạn chọn giờ khác nhé.', 409, 'SLOT_TAKEN'],
};

/** `started`: booking has been turned on, though it may be paused now. */
export async function getBookingStatus(): Promise<{ open: boolean; started: boolean }> {
	const schedule = await prisma.bookingSchedule.findUnique({
		where: { id: SCHEDULE_ID },
		select: { accepting: true },
	});
	return { open: schedule?.accepting ?? false, started: schedule !== null };
}

/** @param movingUserId counts this guest's own agreed time as free, for choosing a new one. */
export async function getAvailability(
	{ movingUserId }: { movingUserId?: string } = {},
	clock: Clock = Date.now,
): Promise<Availability> {
	const now = clock();
	const bookable = bookableSpan(now);
	const schedule = await prisma.bookingSchedule.findUnique({ where: { id: SCHEDULE_ID } });
	const base = {
		now: new Date(now).toISOString(),
		open: schedule !== null,
		accepting: schedule?.accepting ?? false,
		fromDate: dayKey(now),
		untilDate: dayKey(bookable.end),
	};
	if (!base.accepting) return { ...base, slots: [] };
	const own = movingUserId ? await findActive(prisma, movingUserId, now) : null;
	const { windows, busy } = await loadCalendar(prisma, bookable, own?.id);
	return { ...base, slots: freeSlots(windows, busy, now) };
}

function findActive(db: Tx | typeof prisma, userId: string, now: number) {
	return db.bookingAppointment.findFirst({
		where: { userId, ...activeWhere(now) },
		orderBy: { startAt: 'asc' },
	});
}

export async function getGuestBookings(
	userId: string,
	clock: Clock = Date.now,
): Promise<GuestBookings> {
	const now = clock();
	const current = await findActive(prisma, userId, now);
	const past = await prisma.bookingAppointment.findMany({
		where: { userId, ...(current ? { id: { not: current.id } } : {}) },
		orderBy: { updatedAt: 'desc' },
		take: PAST_LIMIT,
	});
	return {
		current: current ? toGuestBooking(current, now) : null,
		past: past.map((row) => toGuestBooking(row, now)),
	};
}

async function assertFree(
	tx: Tx,
	range: Span,
	now: number,
	exceptAppointmentId?: string,
): Promise<void> {
	const { windows, busy } = await loadCalendar(tx, range, exceptAppointmentId);
	const problem = rangeProblem(range, windows, busy, now);
	if (problem) throw new AppError(...RANGE_ERRORS[problem]);
}

function assertAccepting(accepting: boolean): void {
	if (accepting) return;
	throw new AppError('Tôi đang tạm ngừng nhận lịch mới. Bạn quay lại sau nhé.', 409, 'PAUSED');
}

function fingerprintOf({ start, end, mode, suggestedPlace, note }: RequestInput): string {
	return createHash('sha256')
		.update(JSON.stringify([start, end, mode, suggestedPlace, note]))
		.digest('hex');
}

/**
 * Asks for a time. It is not held: others may ask for it too, until the owner approves one.
 * Sending the same key again returns what the first one made.
 */
export async function requestBooking(
	guest: Guest,
	input: RequestInput,
	clock: Clock = Date.now,
): Promise<{ booking: GuestBooking; created: boolean }> {
	const fingerprint = fingerprintOf(input);
	return withLockedSchedule(async (tx, schedule, now) => {
		const earlier = await tx.bookingChange.findUnique({
			where: {
				actorId_operation_idempotencyKey: {
					actorId: guest.id,
					operation: 'REQUEST',
					idempotencyKey: input.idempotencyKey,
				},
			},
			include: { appointment: true },
		});
		if (earlier?.appointment) {
			if (earlier.fingerprint !== fingerprint) {
				throw new AppError(
					'Yêu cầu này đã được gửi với nội dung khác.',
					409,
					'IDEMPOTENCY_MISMATCH',
				);
			}
			return { booking: toGuestBooking(earlier.appointment, now), created: false };
		}

		assertAccepting(schedule.accepting);
		if (await findActive(tx, guest.id, now)) {
			throw new AppError(
				'Bạn đang có một lịch hẹn. Bạn đổi hoặc hủy lịch đó trước khi đặt lịch mới nhé.',
				409,
				'ALREADY_BOOKED',
			);
		}
		const range = { start: input.start, end: input.end };
		await assertFree(tx, range, now);

		const row = await tx.bookingAppointment.create({
			data: {
				scheduleId: SCHEDULE_ID,
				userId: guest.id,
				displayName: guest.name || null,
				email: guest.email,
				mode: input.mode,
				suggestedPlace: input.mode === 'IN_PERSON' ? input.suggestedPlace : null,
				note: input.note,
				...toDates(range),
				changes: {
					create: {
						actorId: guest.id,
						operation: 'REQUEST',
						idempotencyKey: input.idempotencyKey,
						fingerprint,
						toStartAt: new Date(input.start),
					},
				},
			},
		});
		await recordNotice(tx, row, 'REQUESTED', ['GUEST', 'OWNER']);
		return { booking: toGuestBooking(row, now), created: true };
	}, clock);
}

/** The guest's own row or nothing: someone else's id reads the same as one that does not exist. */
async function findOwn(tx: Tx, userId: string, id: string): Promise<BookingAppointment> {
	const row = await tx.bookingAppointment.findFirst({ where: { id, userId } });
	if (!row) throw new AppError('Không tìm thấy lịch hẹn này.', 404, 'NOT_FOUND');
	return row;
}

export async function changeOwnBooking(
	userId: string,
	id: string,
	input: GuestChangeInput,
	clock: Clock = Date.now,
): Promise<GuestBooking> {
	return withLockedSchedule(async (tx, schedule, now) => {
		const row = await findOwn(tx, userId, id);
		// A repeat of a cancellation that already went through.
		if (input.action === 'cancel' && row.status === 'CANCELLED') return toGuestBooking(row, now);
		if (row.version !== input.version) throw staleVersion();
		if (!['PENDING', 'CONFIRMED'].includes(row.status) || row.startAt.getTime() <= now) {
			throw new AppError('Lịch hẹn này không còn thay đổi được nữa.', 409, 'CLOSED');
		}
		if (input.action === 'move') assertAccepting(schedule.accepting);
		switch (input.action) {
			case 'move':
				return toGuestBooking(await move(tx, row, input, now), now);
			case 'keep':
				return toGuestBooking(await keepTime(tx, row), now);
			case 'cancel':
				return toGuestBooking(await cancel(tx, row, now), now);
		}
	}, clock);
}

/** A request still waiting simply moves; an agreed appointment keeps its time until the owner says yes. */
async function move(
	tx: Tx,
	row: BookingAppointment,
	{ start, end }: Span,
	now: number,
): Promise<BookingAppointment> {
	const range = { start, end };
	const current = toSpan(row);
	if (range.start === current.start && range.end === current.end) {
		throw new AppError('Đây đang là giờ hẹn của bạn. Bạn chọn giờ khác nhé.', 400, 'SAME_TIME');
	}
	await assertFree(tx, range, now, row.id);
	const waiting = row.status === 'PENDING';
	const { startAt, endAt } = toDates(range);
	const updated = await tx.bookingAppointment.update({
		where: { id: row.id },
		data: {
			...(waiting ? { startAt, endAt } : { proposedStartAt: startAt, proposedEndAt: endAt }),
			version: { increment: 1 },
			changes: {
				create: {
					actorId: row.userId,
					operation: waiting ? 'MOVE_REQUEST' : 'PROPOSE_TIME',
					fromStartAt: row.startAt,
					toStartAt: startAt,
				},
			},
		},
	});
	if (waiting) {
		await recordNotice(tx, updated, 'REQUEST_MOVED', ['GUEST', 'OWNER'], { previous: row });
	} else {
		await recordNotice(tx, updated, 'CHANGE_REQUESTED', ['OWNER']);
	}
	return updated;
}

/** Takes back a proposed new time. */
async function keepTime(tx: Tx, row: BookingAppointment): Promise<BookingAppointment> {
	if (!row.proposedStartAt) return row;
	const updated = await tx.bookingAppointment.update({
		where: { id: row.id },
		data: {
			proposedStartAt: null,
			proposedEndAt: null,
			version: { increment: 1 },
			changes: {
				create: { actorId: row.userId, operation: 'KEEP_TIME', fromStartAt: row.proposedStartAt },
			},
		},
	});
	await recordNotice(tx, updated, 'CHANGE_WITHDRAWN', ['OWNER']);
	return updated;
}

async function cancel(tx: Tx, row: BookingAppointment, now: number): Promise<BookingAppointment> {
	const updated = await tx.bookingAppointment.update({
		where: { id: row.id },
		data: {
			status: 'CANCELLED',
			proposedStartAt: null,
			proposedEndAt: null,
			closedBy: 'GUEST',
			closedAt: new Date(now),
			version: { increment: 1 },
			changes: {
				create: { actorId: row.userId, operation: 'CANCEL', fromStartAt: row.startAt },
			},
		},
	});
	await recordNotice(tx, updated, 'CANCELLED_BY_GUEST', ['GUEST', 'OWNER']);
	return updated;
}
