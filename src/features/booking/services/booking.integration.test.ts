import { randomUUID } from 'node:crypto';

import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { prisma } from '@/lib/prisma';

import { atTime, HOUR_MS } from '../testing/clock';
import { requestSchema, type RequestInput } from '../schemas';
import {
	changeOwnBooking,
	getAvailability,
	getGuestBookings,
	requestBooking,
	type Guest,
} from './guestService';
import { decideBooking, openSchedule, setAccepting } from './ownerService';
import { getOverview } from './overviewService';
import { notifications } from './notifications';
import {
	addBusy,
	removeBusy,
	updateBusy,
	addWindow,
	removeWindow,
	updateWindow,
} from './windowService';

vi.mock('server-only', () => ({}));

/** Monday 11 January 2027, 04:00 in Vietnam. */
const NOW = atTime('2027-01-11', '04:00');
const clock = () => NOW;
const OWNER = { id: 'owner-1', email: 'owner@example.com' };
const DAY = '2027-01-12';
const at = (time: string, day = DAY) => atTime(day, time);

const guest = (id: string): Guest => ({ id, email: `${id}@example.com`, name: `Khách ${id}` });

function input(from: string, to: string, extra: Partial<RequestInput> = {}): RequestInput {
	return {
		idempotencyKey: randomUUID(),
		start: at(from),
		end: at(to),
		mode: 'ONLINE',
		suggestedPlace: null,
		note: null,
		...extra,
	};
}

async function ask(id: string, from: string, to: string, extra: Partial<RequestInput> = {}) {
	return (await requestBooking(guest(id), input(from, to, extra), clock)).booking;
}

const approve = (id: string, version = 1, when = clock) =>
	decideBooking(OWNER.id, id, { action: 'approve', version, place: null }, when);

async function agreed(id: string, from: string, to: string) {
	const booking = await ask(id, from, to);
	await approve(booking.id);
	return prisma.bookingAppointment.findUniqueOrThrow({ where: { id: booking.id } });
}

const mails = async (appointmentId?: string) =>
	(
		await prisma.bookingMail.findMany({ where: { appointmentId }, orderBy: { createdAt: 'asc' } })
	).map(({ event, recipient }) => `${event}:${recipient}`);

const settled = async (runs: Promise<unknown>[]) => {
	const results = await Promise.allSettled(runs);
	const codes = results.flatMap((result) =>
		result.status === 'rejected' ? [(result.reason as { code?: string }).code] : [],
	);
	return { ok: results.length - codes.length, codes };
};

const code = (value: string) => expect.objectContaining({ code: value });

beforeEach(async () => {
	await prisma.bookingAppointment.deleteMany();
	await prisma.bookingSchedule.deleteMany();
	await openSchedule(OWNER);
	await addWindow({ start: at('08:00'), end: at('12:00'), weeks: 1 }, clock);
});

afterAll(async () => {
	await prisma.bookingAppointment.deleteMany();
	await prisma.bookingSchedule.deleteMany();
	await prisma.$disconnect();
});

describe('asking for a time', () => {
	it('does not hold it: several people may ask, and it stays free until one is approved', async () => {
		await ask('a', '09:00', '10:30');
		await ask('b', '10:00', '11:00');
		expect((await getAvailability({}, clock)).slots).toHaveLength(8);
	});

	it('gives the same request back for the same key, however often it is sent', async () => {
		const same = input('09:00', '10:00', { note: 'Chào anh' });
		const results = await Promise.all(
			Array.from({ length: 10 }, () => requestBooking(guest('a'), same, clock)),
		);
		expect(new Set(results.map(({ booking }) => booking.id)).size).toBe(1);
		expect(results.filter(({ created }) => created)).toHaveLength(1);
		expect(await mails()).toEqual(['REQUESTED:GUEST', 'REQUESTED:OWNER']);
		expect(await prisma.bookingChange.count()).toBe(1);
	});

	it('refuses a key reused for something else', async () => {
		const first = input('09:00', '10:00');
		await requestBooking(guest('a'), first, clock);
		await expect(requestBooking(guest('a'), { ...first, end: at('09:30') }, clock)).rejects.toEqual(
			code('IDEMPOTENCY_MISMATCH'),
		);
	});

	it('keeps one live request per person, also when two are sent at once', async () => {
		const { ok, codes } = await settled([ask('a', '09:00', '09:30'), ask('a', '10:00', '10:30')]);
		expect(ok).toBe(1);
		expect(codes).toEqual(['ALREADY_BOOKED']);
	});

	it('lets a person ask again once the meeting is over or the request has lapsed', async () => {
		await agreed('a', '08:00', '09:00');
		await ask('b', '09:00', '09:30');
		await addWindow(
			{ start: at('08:00', '2027-01-13'), end: at('09:00', '2027-01-13'), weeks: 1 },
			clock,
		);
		const next = {
			...input('08:00', '08:30'),
			start: at('08:00', '2027-01-13'),
			end: at('08:30', '2027-01-13'),
		};
		await expect(requestBooking(guest('a'), next, () => at('09:00') - 1)).rejects.toEqual(
			code('ALREADY_BOOKED'),
		);
		await requestBooking(guest('a'), next, () => at('09:00'));
		await requestBooking(guest('b'), { ...next, idempotencyKey: randomUUID() }, () => at('09:00'));
		expect((await getGuestBookings('b', () => at('09:00'))).past[0].state).toBe('EXPIRED');
	});

	it('refuses time that is closed, taken, too near, or paused', async () => {
		await expect(ask('a', '13:00', '13:30')).rejects.toEqual(code('SLOT_TAKEN'));
		await agreed('b', '09:00', '10:00');
		await expect(ask('a', '09:30', '10:30')).rejects.toEqual(code('SLOT_TAKEN'));
		await expect(
			requestBooking(guest('a'), input('10:00', '10:30'), () => at('10:00') - 4 * HOUR_MS + 1),
		).rejects.toEqual(code('TOO_SOON'));
		await setAccepting(false);
		await expect(ask('a', '10:00', '10:30')).rejects.toEqual(code('PAUSED'));
		expect((await getAvailability({}, clock)).slots).toEqual([]);
		expect((await getGuestBookings('b', clock)).current?.state).toBe('CONFIRMED');
	});

	it('takes who is asking from the session alone', () => {
		const body = { ...input('09:00', '10:00'), email: 'x@example.com' };
		expect(requestSchema.safeParse(body).success).toBe(false);
	});

	it('saves neither the request nor its mail when one of them fails', async () => {
		await prisma.$executeRawUnsafe(
			`ALTER TABLE "BookingMail" ADD CONSTRAINT "test_no_mail" CHECK ("event" <> 'REQUESTED')`,
		);
		try {
			await expect(ask('a', '09:00', '10:00')).rejects.toThrow();
		} finally {
			await prisma.$executeRawUnsafe(`ALTER TABLE "BookingMail" DROP CONSTRAINT "test_no_mail"`);
		}
		expect(await prisma.bookingAppointment.count()).toBe(0);
		await ask('a', '09:00', '10:00');
	});
});

describe('approving', () => {
	it('gives a contested time to one, and tells the others', async () => {
		const [a, b, c] = [
			await ask('a', '09:00', '10:00'),
			await ask('b', '09:30', '10:30'),
			await ask('c', '10:30', '11:00'),
		];
		const { ok, codes } = await settled([approve(a.id), approve(b.id)]);
		expect(ok).toBe(1);
		// The loser was declined first, so its old version no longer matches.
		expect(codes).toEqual(['STALE_VERSION']);
		const rows = await prisma.bookingAppointment.findMany({ orderBy: { userId: 'asc' } });
		expect(rows.map(({ status }) => status).sort()).toEqual(['CONFIRMED', 'DECLINED', 'PENDING']);
		expect(rows[2]).toMatchObject({ id: c.id, status: 'PENDING' });
		expect((await mails()).filter((mail) => mail.startsWith('TAKEN'))).toHaveLength(1);
		expect((await getAvailability({}, clock)).slots).toHaveLength(6);
	});

	it('is refused by the database itself if two approved times ever overlap', async () => {
		await agreed('a', '09:00', '10:00');
		const other = await ask('b', '10:00', '11:00');
		await expect(
			prisma.bookingAppointment.update({
				where: { id: other.id },
				data: { status: 'CONFIRMED', startAt: new Date(at('09:30')) },
			}),
		).rejects.toThrow();
	});

	it('works even after the owner took the free time away, but not once it has begun', async () => {
		const booking = await ask('a', '09:00', '10:00');
		const [window] = await prisma.bookingWindow.findMany();
		await removeWindow(window.id, false);
		await expect(approve(booking.id, 1, () => at('09:00'))).rejects.toEqual(code('CLOSED'));
		await approve(booking.id);
	});

	it('carries the link to the guest, who sees it only once agreed', async () => {
		const booking = await ask('a', '09:00', '10:00');
		await decideBooking(
			OWNER.id,
			booking.id,
			{ action: 'approve', version: 1, place: 'https://meet.example/x' },
			clock,
		);
		expect((await getGuestBookings('a', clock)).current).toMatchObject({
			state: 'CONFIRMED',
			place: 'https://meet.example/x',
		});
	});

	it('declines with a message, and the guest may ask again', async () => {
		const booking = await ask('a', '09:00', '10:00');
		await decideBooking(
			OWNER.id,
			booking.id,
			{ action: 'decline', version: 1, message: 'Hôm đó bận' },
			clock,
		);
		const { current, past } = await getGuestBookings('a', clock);
		expect(current).toBeNull();
		expect(past[0]).toMatchObject({
			state: 'DECLINED',
			closedBy: 'OWNER',
			closeMessage: 'Hôm đó bận',
		});
		await ask('a', '09:00', '10:00');
	});
});

describe('changing one’s mind', () => {
	it('moves a waiting request at once', async () => {
		const { id } = await ask('a', '09:00', '10:00');
		const moved = await changeOwnBooking(
			'a',
			id,
			{ action: 'move', version: 1, start: at('10:00'), end: at('10:30') },
			clock,
		);
		expect(moved).toMatchObject({ state: 'PENDING', version: 2, proposed: null });
		expect(new Date(moved.startAt).getTime()).toBe(at('10:00'));
		expect(await mails(id)).toContain('REQUEST_MOVED:OWNER');
	});

	it('keeps the agreed time until the owner accepts the new one', async () => {
		const { id } = await agreed('a', '09:00', '10:00');
		const asked = await changeOwnBooking(
			'a',
			id,
			{ action: 'move', version: 2, start: at('09:30'), end: at('11:00') },
			clock,
		);
		expect(asked.proposed).not.toBeNull();
		expect((await getAvailability({}, clock)).slots).toHaveLength(6);
		expect((await getAvailability({ movingUserId: 'a' }, clock)).slots).toHaveLength(8);
		await approve(id, 3);
		const { current } = await getGuestBookings('a', clock);
		expect(current).toMatchObject({ state: 'CONFIRMED', proposed: null });
		expect(new Date(current!.startAt).getTime()).toBe(at('09:30'));
		expect((await getAvailability({}, clock)).slots).toHaveLength(5);
	});

	it('clears an old meeting link when approving a move without it', async () => {
		const { id } = await ask('a', '09:00', '10:00');
		await decideBooking(
			OWNER.id,
			id,
			{ action: 'approve', version: 1, place: 'https://example.org/old' },
			clock,
		);
		await changeOwnBooking(
			'a',
			id,
			{ action: 'move', version: 2, start: at('10:00'), end: at('11:00') },
			clock,
		);
		await decideBooking(
			OWNER.id,
			id,
			{ action: 'approve', version: 3, mode: 'IN_PERSON', place: null },
			clock,
		);
		expect((await getGuestBookings('a', clock)).current).toMatchObject({
			mode: 'IN_PERSON',
			place: null,
		});
		const mail = await prisma.bookingMail.findFirstOrThrow({
			where: { appointmentId: id, event: 'MOVED' },
		});
		expect(mail.payload).toMatchObject({ place: null });
	});

	it('leaves everything as it was when the new time has gone meanwhile', async () => {
		const { id } = await agreed('a', '09:00', '10:00');
		await agreed('b', '10:00', '11:00');
		const before = await mails(id);
		await expect(
			changeOwnBooking(
				'a',
				id,
				{ action: 'move', version: 2, start: at('10:30'), end: at('11:30') },
				clock,
			),
		).rejects.toEqual(code('SLOT_TAKEN'));
		expect((await getGuestBookings('a', clock)).current).toMatchObject({
			version: 2,
			proposed: null,
		});
		expect(await mails(id)).toEqual(before);
	});

	it('drops a proposed time that goes to someone else, and keeps the agreed one', async () => {
		const { id } = await agreed('a', '09:00', '10:00');
		await changeOwnBooking(
			'a',
			id,
			{ action: 'move', version: 2, start: at('11:00'), end: at('11:30') },
			clock,
		);
		const { toldOthers } = await approve((await ask('b', '11:00', '12:00')).id);
		expect(toldOthers).toBe(1);
		expect((await getGuestBookings('a', clock)).current).toMatchObject({
			state: 'CONFIRMED',
			proposed: null,
		});
		expect(await mails(id)).toContain('CHANGE_DECLINED:GUEST');
	});

	it('takes a proposal back', async () => {
		const { id } = await agreed('a', '09:00', '10:00');
		await changeOwnBooking(
			'a',
			id,
			{ action: 'move', version: 2, start: at('11:00'), end: at('11:30') },
			clock,
		);
		const kept = await changeOwnBooking('a', id, { action: 'keep', version: 3 }, clock);
		expect(kept).toMatchObject({ state: 'CONFIRMED', proposed: null, version: 4 });
	});

	it('refuses a cancellation from a tab that shows the old time', async () => {
		const { id } = await ask('a', '09:00', '10:00');
		await changeOwnBooking(
			'a',
			id,
			{ action: 'move', version: 1, start: at('10:00'), end: at('11:00') },
			clock,
		);
		await expect(
			changeOwnBooking('a', id, { action: 'cancel', version: 1 }, clock),
		).rejects.toEqual(code('STALE_VERSION'));
	});

	it('cancels once however often it is sent, and frees the time', async () => {
		const { id } = await agreed('a', '09:00', '10:00');
		const cancel = () => changeOwnBooking('a', id, { action: 'cancel', version: 2 }, clock);
		await Promise.all([cancel(), cancel()]);
		expect((await mails(id)).filter((mail) => mail.startsWith('CANCELLED'))).toHaveLength(2);
		await ask('b', '09:00', '10:00');
	});

	it('is closed from the minute the meeting starts', async () => {
		const { id } = await agreed('a', '09:00', '10:00');
		await expect(
			changeOwnBooking('a', id, { action: 'cancel', version: 2 }, () => at('09:00')),
		).rejects.toEqual(code('CLOSED'));
	});

	it('shows and changes nothing of someone else’s', async () => {
		const { id } = await ask('a', '09:00', '10:00');
		await expect(
			changeOwnBooking('b', id, { action: 'cancel', version: 1 }, clock),
		).rejects.toEqual(code('NOT_FOUND'));
		expect(await getGuestBookings('b', clock)).toEqual({ current: null, past: [] });
	});
});

describe('the owner’s calendar', () => {
	const windows = async () =>
		(await prisma.bookingWindow.findMany({ orderBy: { startAt: 'asc' } })).map((row) => [
			row.startAt.getTime(),
			row.endAt.getTime(),
		]);

	it('repeats weekly and joins free time that touches', async () => {
		await addWindow({ start: at('12:00'), end: at('13:00'), weeks: 3 }, clock);
		expect(await windows()).toEqual([
			[at('08:00'), at('13:00')],
			[at('12:00', '2027-01-19'), at('13:00', '2027-01-19')],
			[at('12:00', '2027-01-26'), at('13:00', '2027-01-26')],
		]);
	});

	it('removes one week, or that week and the ones after', async () => {
		await addWindow({ start: at('14:00'), end: at('15:00'), weeks: 3 }, clock);
		const rows = await prisma.bookingWindow.findMany({ orderBy: { startAt: 'asc' } });
		await removeWindow(rows[2].id, true);
		expect(await windows()).toHaveLength(2);
		await expect(removeWindow(rows[2].id, false)).rejects.toEqual(code('STALE_VERSION'));
	});

	it('moves free time onto its own old place', async () => {
		const [row] = await prisma.bookingWindow.findMany();
		await updateWindow(row.id, { start: at('09:00'), end: at('13:00') }, clock);
		expect(await windows()).toEqual([[at('09:00'), at('13:00')]]);
	});

	it('takes the time out of the calendar when the owner cancels because they are busy', async () => {
		const { id } = await agreed('a', '09:00', '10:00');
		await decideBooking(
			OWNER.id,
			id,
			{ action: 'cancel', version: 2, message: null, removeTime: true },
			clock,
		);
		expect(await windows()).toEqual([
			[at('08:00'), at('09:00')],
			[at('10:00'), at('12:00')],
		]);
	});

	it('never leaves an approved time free when closing and asking race', async () => {
		const [row] = await prisma.bookingWindow.findMany();
		const { ok, codes } = await settled([removeWindow(row.id, false), ask('a', '09:00', '10:00')]);
		expect(ok + codes.length).toBe(2);
		if (codes.length) expect(codes).toEqual(['SLOT_TAKEN']);
		expect(await windows()).toEqual([]);
	});

	it('belongs to the admin who turned it on', async () => {
		await ask('a', '09:00', '10:00', { note: 'Riêng tư' });
		await expect(openSchedule({ id: 'admin-2', email: 'b@example.com' })).rejects.toEqual(
			code('NOT_OWNER'),
		);
		const theirs = await getOverview('admin-2', '2027-01-11', clock);
		expect(theirs).toMatchObject({ isOwner: false, waiting: [], week: [], windows: [] });
		const mine = await getOverview(OWNER.id, '2027-01-11', clock);
		expect(mine.waiting).toHaveLength(1);
		expect(mine.waiting[0].note).toBe('Riêng tư');
		expect(mine.windows).toHaveLength(1);
	});
});

describe('private busy time and notifications', () => {
	it('keeps recurring blocks even when free time is added later', async () => {
		await addBusy({ start: at('13:00'), end: at('14:00'), weeks: 3 }, clock);
		await addWindow({ start: at('12:00'), end: at('15:00'), weeks: 3 }, clock);
		const rows = await prisma.bookingBusy.findMany({ orderBy: { startAt: 'asc' } });
		expect(rows).toHaveLength(3);
		for (const row of rows)
			expect((await getAvailability({}, clock)).slots).not.toContain(row.startAt.getTime());
		await expect(ask('a', '12:30', '13:30')).rejects.toEqual(code('SLOT_TAKEN'));
		await updateBusy(rows[0].id, { start: at('14:00'), end: at('15:00') }, clock);
		await removeBusy(rows[1].id, true);
		expect(await prisma.bookingBusy.count()).toBe(1);
		expect((await getAvailability({}, clock)).slots).toContain(at('13:00'));
		await removeBusy(rows[0].id, false);
		expect((await getAvailability({}, clock)).slots).toContain(at('14:00'));
	});
	it('serializes busy time against guest requests', async () => {
		const block = () => addBusy({ start: at('09:00'), end: at('10:00'), weeks: 1 }, clock);
		const result = await settled([ask('a', '09:00', '10:00'), block()]);
		expect(result).toEqual({ ok: 1, codes: ['SLOT_TAKEN'] });
	});
	it('protects confirmed bookings and limits web notices to their recipients', async () => {
		await agreed('a', '09:00', '10:00');
		await expect(
			addBusy({ start: at('09:30'), end: at('10:30'), weeks: 2 }, clock),
		).rejects.toEqual(code('SLOT_TAKEN'));
		expect(await notifications('a', false)).toHaveLength(2);
		expect(await notifications('b', true)).toHaveLength(0);
		expect(await notifications(OWNER.id, false)).toHaveLength(0);
		expect(await notifications(OWNER.id, true)).toMatchObject([{ href: '/admin/lich-hen' }]);
		expect(await prisma.bookingMail.count({ where: { state: { not: 'WEB' } } })).toBe(0);
	});
});
