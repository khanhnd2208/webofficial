import 'server-only';

import type { BookingAppointment, BookingMail, Prisma } from '@prisma/client';

import { prisma } from '@/lib/prisma';

import { DAY_MS, dayKey, dayStart, weekStart } from '../domain/time';
import type {
	AdminBooking,
	AdminOverview,
	BookingMailEvent,
	MailRecipient,
	MailState,
} from '../types';
import { bookingMailConfig } from './mailSender';
import { proposalOf, SCHEDULE_ID, toGuestBooking, toRange, type Clock } from './store';

const LIST_LIMIT = 100;
const PAST_LIMIT = 50;

type Row = BookingAppointment & { mails: BookingMail[] };

function toAdminBooking(row: Row, now: number): AdminBooking {
	return {
		...toGuestBooking(row, now),
		displayName: row.displayName,
		email: row.email,
		createdAt: row.createdAt.toISOString(),
		failedMails: row.mails.map((mail) => ({
			id: mail.id,
			recipient: mail.recipient as MailRecipient,
			event: mail.event as BookingMailEvent,
			state: mail.state as MailState,
		})),
	};
}

/** Everything the Studio page shows, for the week a date falls in; this week without one. */
export async function getOverview(
	userId: string,
	date: string | null = null,
	clock: Clock = Date.now,
): Promise<AdminOverview> {
	const now = clock();
	const monday = weekStart(date ?? dayKey(now));
	const at = new Date(now);
	const schedule = await prisma.bookingSchedule.findUnique({ where: { id: SCHEDULE_ID } });
	const base = {
		now: at.toISOString(),
		mailReady: bookingMailConfig() !== null,
		weekStart: monday,
		windows: [],
		week: [],
		waiting: [],
		upcoming: [],
		past: [],
	};
	if (!schedule) return { ...base, schedule: null, isOwner: true };
	if (schedule.ownerUserId !== userId) return { ...base, schedule: null, isOwner: false };

	const from = dayStart(monday)!;
	const inWeek = {
		startAt: { lt: new Date(from + 7 * DAY_MS) },
		endAt: { gt: new Date(from) },
	};
	const list = async (
		where: Prisma.BookingAppointmentWhereInput,
		order: 'asc' | 'desc' = 'asc',
		take = LIST_LIMIT,
	) => {
		const rows = await prisma.bookingAppointment.findMany({
			where,
			orderBy: { startAt: order },
			take,
			include: { mails: { where: { state: 'FAILED' } } },
		});
		return rows;
	};
	const [windows, week, waiting, upcoming, past] = await Promise.all([
		prisma.bookingWindow.findMany({ where: inWeek, orderBy: { startAt: 'asc' } }),
		list({ ...inWeek, status: { in: ['PENDING', 'CONFIRMED'] } }),
		list({
			startAt: { gt: at },
			OR: [{ status: 'PENDING' }, { status: 'CONFIRMED', proposedStartAt: { gt: at } }],
		}),
		list({ status: 'CONFIRMED', endAt: { gt: at } }),
		list(
			{ OR: [{ endAt: { lte: at } }, { status: { in: ['DECLINED', 'CANCELLED'] } }] },
			'desc',
			PAST_LIMIT,
		),
	]);
	const show = (rows: Row[]) => rows.map((row) => toAdminBooking(row, now));
	return {
		...base,
		schedule: { accepting: schedule.accepting, ownerEmail: schedule.ownerEmail },
		isOwner: true,
		windows: windows.map((row) => ({ id: row.id, ...toRange(row) })),
		week: show(week),
		waiting: show(waiting.filter((row) => row.status === 'PENDING' || proposalOf(row, now))),
		upcoming: show(upcoming),
		past: show(past),
	};
}

/** Requests waiting for this owner; zero for anyone else. */
export async function countWaiting(userId: string, clock: Clock = Date.now): Promise<number> {
	const at = new Date(clock());
	return prisma.bookingAppointment.count({
		where: {
			schedule: { ownerUserId: userId },
			startAt: { gt: at },
			OR: [{ status: 'PENDING' }, { status: 'CONFIRMED', proposedStartAt: { gt: at } }],
		},
	});
}
