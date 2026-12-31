import 'server-only';

import type { BookingAppointment } from '@prisma/client';

import { AppError } from '@/lib/appError';
import { prisma } from '@/lib/prisma';

import type { OwnerDecisionInput } from '../schemas';
import { queueMail } from './mailQueue';
import {
	proposalOf,
	SCHEDULE_ID,
	staleVersion,
	toSpan,
	withLockedSchedule,
	type Clock,
	type Tx,
} from './store';
import { cutFreeTime } from './windowService';

export interface Owner {
	id: string;
	email: string;
}

/** Turns booking on. The admin who does it becomes the owner; a second try changes nothing. */
export async function openSchedule(owner: Owner): Promise<void> {
	await prisma.bookingSchedule.createMany({
		data: { id: SCHEDULE_ID, ownerUserId: owner.id, ownerEmail: owner.email },
		skipDuplicates: true,
	});
	await assertOwner(owner.id);
}

/** Being an admin is not enough: requests hold private notes meant for one person. */
export async function assertOwner(userId: string): Promise<void> {
	const schedule = await prisma.bookingSchedule.findUnique({ where: { id: SCHEDULE_ID } });
	if (schedule && schedule.ownerUserId !== userId) {
		throw new AppError('Chỉ chủ lịch mới xem được phần này.', 403, 'NOT_OWNER');
	}
}

/** Pausing stops new requests and changes; agreed appointments stay. */
export async function setAccepting(accepting: boolean): Promise<void> {
	await withLockedSchedule((tx) =>
		tx.bookingSchedule.update({ where: { id: SCHEDULE_ID }, data: { accepting } }),
	);
}

export async function retryMail(id: string, clock: Clock = Date.now): Promise<void> {
	const { count } = await prisma.bookingMail.updateMany({
		where: { id, state: 'FAILED' },
		data: { state: 'QUEUED', attempts: 0, nextAttemptAt: new Date(clock()), errorCode: null },
	});
	if (count === 0) throw new AppError('Thư này không còn cần gửi lại.', 409, 'STALE_VERSION');
}

/** @returns how many other people were told their time is gone. */
export async function decideBooking(
	ownerId: string,
	id: string,
	input: OwnerDecisionInput,
	clock: Clock = Date.now,
): Promise<{ toldOthers: number }> {
	return withLockedSchedule(async (tx, _schedule, now) => {
		const row = await tx.bookingAppointment.findUnique({ where: { id } });
		if (!row) throw new AppError('Không tìm thấy lịch hẹn này.', 404, 'NOT_FOUND');
		if (row.version !== input.version) throw staleVersion();
		const step = { tx, row, now, ownerId };
		switch (input.action) {
			case 'approve':
				return { toldOthers: await approve(step, input) };
			case 'decline':
				await decline(step, input.message);
				break;
			case 'cancel':
				await cancel(step, input);
				break;
			case 'place':
				await setPlace(step, input);
		}
		return { toldOthers: 0 };
	}, clock);
}

interface Step {
	tx: Tx;
	row: BookingAppointment;
	now: number;
	ownerId: string;
}

type Input<A extends OwnerDecisionInput['action']> = Extract<OwnerDecisionInput, { action: A }>;

function closed(): AppError {
	return new AppError('Lịch hẹn này đã qua hoặc đã đóng.', 409, 'CLOSED');
}

function isWaiting({ row, now }: Step): boolean {
	return row.status === 'PENDING' && row.startAt.getTime() > now;
}

/** Agrees to a request, or to the new time asked for on an agreed appointment. */
async function approve(step: Step, input: Input<'approve'>): Promise<number> {
	const { tx, row, now, ownerId } = step;
	const proposal = proposalOf(row, now);
	if (!proposal && !isWaiting(step)) throw closed();
	const time = proposal ?? { startAt: row.startAt, endAt: row.endAt };
	const overlapping = { startAt: { lt: time.endAt }, endAt: { gt: time.startAt } };

	const clash = await tx.bookingAppointment.findFirst({
		where: { ...overlapping, status: 'CONFIRMED', id: { not: row.id } },
	});
	if (clash) throw new AppError('Giờ này trùng với một lịch hẹn đã duyệt.', 409, 'SLOT_TAKEN');

	const updated = await tx.bookingAppointment.update({
		where: { id: row.id },
		data: {
			status: 'CONFIRMED',
			startAt: time.startAt,
			endAt: time.endAt,
			proposedStartAt: null,
			proposedEndAt: null,
			mode: input.mode ?? row.mode,
			place: input.place ?? row.place,
			version: { increment: 1 },
			changes: {
				create: {
					actorId: ownerId,
					operation: proposal ? 'APPROVE_TIME' : 'APPROVE',
					fromStartAt: row.startAt,
					toStartAt: time.startAt,
				},
			},
		},
	});
	await queueMail(tx, updated, proposal ? 'MOVED' : 'APPROVED', ['GUEST'], {
		previous: proposal ? row : undefined,
	});
	return releaseOthers(step, time);
}

/** Tells everyone else who asked for this time that it is gone. */
async function releaseOthers(
	{ tx, row, now }: Step,
	time: { startAt: Date; endAt: Date },
): Promise<number> {
	const requests = await tx.bookingAppointment.findMany({
		where: {
			id: { not: row.id },
			status: 'PENDING',
			startAt: { lt: time.endAt, gt: new Date(now) },
			endAt: { gt: time.startAt },
		},
	});
	for (const other of requests) {
		const updated = await tx.bookingAppointment.update({
			where: { id: other.id },
			data: {
				status: 'DECLINED',
				closedBy: 'SYSTEM',
				closedAt: new Date(now),
				version: { increment: 1 },
				changes: {
					create: { actorId: 'system', operation: 'TIME_TAKEN', fromStartAt: other.startAt },
				},
			},
		});
		await queueMail(tx, updated, 'TAKEN', ['GUEST']);
	}

	const proposals = await tx.bookingAppointment.findMany({
		where: {
			id: { not: row.id },
			status: 'CONFIRMED',
			startAt: { gt: new Date(now) },
			proposedStartAt: { lt: time.endAt },
			proposedEndAt: { gt: time.startAt },
		},
	});
	for (const other of proposals) await dropProposal(tx, other, 'system');
	return requests.length + proposals.length;
}

/** The new time is refused; the agreed one stands. */
async function dropProposal(
	tx: Tx,
	row: BookingAppointment,
	actorId: string,
	message?: string | null,
): Promise<void> {
	const updated = await tx.bookingAppointment.update({
		where: { id: row.id },
		data: {
			proposedStartAt: null,
			proposedEndAt: null,
			version: { increment: 1 },
			changes: {
				create: { actorId, operation: 'DECLINE_TIME', fromStartAt: row.proposedStartAt },
			},
		},
	});
	await queueMail(tx, updated, 'CHANGE_DECLINED', ['GUEST'], { message });
}

async function decline(step: Step, message: string | null): Promise<void> {
	const { tx, row, now, ownerId } = step;
	if (proposalOf(row, now)) return dropProposal(tx, row, ownerId, message);
	if (!isWaiting(step)) throw closed();
	await close(step, 'DECLINED', message);
}

async function cancel(step: Step, input: Input<'cancel'>): Promise<void> {
	const { tx, row, now } = step;
	if (row.status !== 'CONFIRMED' || row.startAt.getTime() <= now) throw closed();
	await close(step, 'CANCELLED', input.message);
	if (input.removeTime) await cutFreeTime(tx, toSpan(row));
}

async function close(
	{ tx, row, now, ownerId }: Step,
	status: 'DECLINED' | 'CANCELLED',
	message: string | null,
): Promise<void> {
	const updated = await tx.bookingAppointment.update({
		where: { id: row.id },
		data: {
			status,
			proposedStartAt: null,
			proposedEndAt: null,
			closedBy: 'OWNER',
			closeMessage: message,
			closedAt: new Date(now),
			version: { increment: 1 },
			changes: {
				create: {
					actorId: ownerId,
					operation: status === 'DECLINED' ? 'DECLINE' : 'CANCEL',
					fromStartAt: row.startAt,
				},
			},
		},
	});
	const event = status === 'DECLINED' ? 'DECLINED' : 'CANCELLED_BY_OWNER';
	await queueMail(tx, updated, event, ['GUEST'], { message });
}

/** Sets how to meet. The guest hears of it only when something changed. */
async function setPlace(step: Step, { mode, place }: Input<'place'>): Promise<void> {
	const { tx, row, now, ownerId } = step;
	if (row.status !== 'CONFIRMED' || row.endAt.getTime() <= now) throw closed();
	if (row.mode === mode && row.place === place) return;
	const updated = await tx.bookingAppointment.update({
		where: { id: row.id },
		data: {
			mode,
			place,
			version: { increment: 1 },
			changes: { create: { actorId: ownerId, operation: 'SET_PLACE', fromStartAt: row.startAt } },
		},
	});
	await queueMail(tx, updated, 'PLACE', ['GUEST']);
}
