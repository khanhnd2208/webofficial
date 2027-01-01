import { randomUUID } from 'node:crypto';

import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { prisma } from '@/lib/prisma';

import { atTime } from '../testing/clock';
import { changeOwnBooking, requestBooking } from './guestService';
import { deliverDueMail } from './mailSender';
import { decideBooking, openSchedule, retryMail } from './ownerService';
import { addWindow } from './windowService';

vi.mock('server-only', () => ({}));

const at = (time: string) => atTime('2027-01-12', time);
/** Queued mail is due at the real time of writing, so these tests send a little after it. */
const booked = atTime('2027-01-11', '04:00');
const MINUTE = 60_000;

interface Sent {
	to: string[];
	subject: string;
	text: string;
	html: string;
	key: string;
}
let sent: Sent[] = [];
let answer: (mail: Sent) => Response | Promise<Response>;

const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
	const mail = {
		...JSON.parse(String(init.body)),
		key: (init.headers as Record<string, string>)['Idempotency-Key'],
	} as Sent;
	sent.push(mail);
	return answer(mail);
});

async function ask(id = 'a', note: string | null = null) {
	const { booking } = await requestBooking(
		{ id, email: `${id}@example.com`, name: 'Lan <b>' },
		{
			idempotencyKey: randomUUID(),
			start: at('09:00'),
			end: at('10:00'),
			mode: 'ONLINE',
			suggestedPlace: null,
			note,
		},
		() => booked,
	);
	await prisma.bookingMail.updateMany({ data: { nextAttemptAt: new Date(booked) } });
	return booking;
}

const states = async () =>
	(await prisma.bookingMail.findMany({ orderBy: [{ version: 'asc' }, { recipient: 'asc' }] })).map(
		({ event, recipient, state }) => `${event}:${recipient}:${state}`,
	);

beforeEach(async () => {
	vi.stubEnv('RESEND_API_KEY', 'test-key');
	vi.stubEnv('INQUIRY_FROM_EMAIL', 'site@example.com');
	vi.stubGlobal('fetch', fetchMock);
	vi.spyOn(console, 'error').mockImplementation(() => undefined);
	sent = [];
	answer = () => new Response('{}', { status: 200 });
	await prisma.bookingAppointment.deleteMany();
	await prisma.bookingSchedule.deleteMany();
	await openSchedule({ id: 'owner-1', email: 'owner@example.com' });
	await addWindow({ start: at('08:00'), end: at('12:00'), weeks: 1 }, () => booked);
});

afterEach(() => {
	vi.unstubAllEnvs();
	vi.unstubAllGlobals();
});

afterAll(async () => {
	await prisma.bookingAppointment.deleteMany();
	await prisma.bookingSchedule.deleteMany();
	await prisma.$disconnect();
});

describe('booking mail', () => {
	it('reaches the guest and the owner, and keeps the note out of it', async () => {
		await ask('a', 'Chuyện riêng <script>alert(1)</script>');
		expect(await deliverDueMail(() => booked + 1)).toBe(2);
		expect(sent.map(({ to }) => to[0]).sort()).toEqual(['a@example.com', 'owner@example.com']);
		const all = JSON.stringify(sent) + JSON.stringify(await prisma.bookingMail.findMany());
		expect(all).not.toContain('Chuyện riêng');
		expect(sent.every(({ html }) => !html.includes('Lan <b>'))).toBe(true);
		expect(sent.some(({ html }) => html.includes('Lan &lt;b&gt;'))).toBe(true);
		expect(sent[0].text).toContain('09:00 – 10:00, Thứ Ba, 12 tháng 1 năm 2027');
	});

	it('retries only the one that failed, under the same key, then gives up', async () => {
		await ask();
		answer = ({ to }) => new Response('', { status: to[0] === 'owner@example.com' ? 503 : 200 });
		let time = booked + 1;
		await deliverDueMail(() => time);
		expect(await states()).toEqual(['REQUESTED:GUEST:SENT', 'REQUESTED:OWNER:RETRY']);
		await deliverDueMail(() => time);
		expect(sent).toHaveLength(2);
		for (const minutes of [1, 5, 30, 120]) {
			time += minutes * MINUTE;
			await deliverDueMail(() => time);
		}
		expect(sent).toHaveLength(6);
		expect(
			new Set(sent.filter(({ to }) => to[0] === 'owner@example.com').map(({ key }) => key)).size,
		).toBe(1);
		expect(await states()).toEqual(['REQUESTED:GUEST:SENT', 'REQUESTED:OWNER:FAILED']);

		answer = () => new Response('{}', { status: 200 });
		const failed = await prisma.bookingMail.findFirstOrThrow({ where: { state: 'FAILED' } });
		await retryMail(failed.id, () => time);
		await deliverDueMail(() => time);
		expect(await states()).toEqual(['REQUESTED:GUEST:SENT', 'REQUESTED:OWNER:SENT']);
	});

	it('does not retry an address the provider refuses', async () => {
		await ask();
		answer = () => new Response('secret detail', { status: 422 });
		await deliverDueMail(() => booked + 1);
		const rows = await prisma.bookingMail.findMany();
		expect(rows.map(({ state, errorCode }) => `${state}:${errorCode}`)).toEqual([
			'FAILED:HTTP_422',
			'FAILED:HTTP_422',
		]);
	});

	it('takes over from a sender that died, with the same key', async () => {
		await ask();
		await prisma.bookingMail.updateMany({
			data: { state: 'SENDING', attempts: 1, leaseUntil: new Date(booked + MINUTE) },
		});
		expect(await deliverDueMail(() => booked + MINUTE - 1)).toBe(0);
		expect(await deliverDueMail(() => booked + MINUTE + 1)).toBe(2);
	});

	it('sends each mail once when several servers try together', async () => {
		await ask();
		await Promise.all(Array.from({ length: 5 }, () => deliverDueMail(() => booked + 1)));
		expect(sent).toHaveLength(2);
		expect(new Set(sent.map(({ key }) => key)).size).toBe(2);
	});

	it('sends the updated waiting time to both people when the first receipt is delayed', async () => {
		const { id } = await ask();
		await changeOwnBooking(
			'a',
			id,
			{ action: 'move', version: 1, start: at('10:00'), end: at('11:00') },
			() => booked,
		);
		await prisma.bookingMail.updateMany({ data: { nextAttemptAt: new Date(booked) } });
		await deliverDueMail(() => booked + 1);
		expect(sent).toHaveLength(2);
		expect(sent.flatMap((mail) => mail.to).sort()).toEqual(['a@example.com', 'owner@example.com']);
		for (const mail of sent) expect(mail.text).toContain('10:00 – 11:00');
	});

	it('drops what a later change has made untrue', async () => {
		const { id } = await ask();
		await changeOwnBooking(
			'a',
			id,
			{ action: 'move', version: 1, start: at('10:00'), end: at('11:00') },
			() => booked,
		);
		await decideBooking(
			'owner-1',
			id,
			{ action: 'approve', version: 2, place: null },
			() => booked,
		);
		await prisma.bookingMail.updateMany({ data: { nextAttemptAt: new Date(booked) } });
		await deliverDueMail(() => booked + 1);
		expect(await states()).toEqual([
			'REQUESTED:GUEST:SUPERSEDED',
			'REQUESTED:OWNER:SUPERSEDED',
			'REQUEST_MOVED:GUEST:SUPERSEDED',
			'REQUEST_MOVED:OWNER:SUPERSEDED',
			'APPROVED:GUEST:SENT',
		]);
		expect(sent).toHaveLength(1);
		expect(sent[0].text).toContain('10:00 – 11:00');
	});

	it('waits in the queue while mail is not set up', async () => {
		vi.stubEnv('RESEND_API_KEY', '');
		await ask();
		expect(await deliverDueMail(() => booked + 1)).toBe(0);
		expect(await states()).toEqual(['REQUESTED:GUEST:QUEUED', 'REQUESTED:OWNER:QUEUED']);
	});
});
