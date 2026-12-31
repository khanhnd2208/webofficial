import { randomUUID } from 'node:crypto';

import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AppError } from '@/lib/appError';

const mocks = vi.hoisted(() => ({
	getApiUser: vi.fn(),
	assertScopedRateLimit: vi.fn(),
	requestBooking: vi.fn(),
	changeOwnBooking: vi.fn(),
	getAvailability: vi.fn(),
	getGuestBookings: vi.fn(),
	assertOwner: vi.fn(),
	openSchedule: vi.fn(),
	setAccepting: vi.fn(),
	decideBooking: vi.fn(),
	getOverview: vi.fn(),
	addWindow: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('next/server', async (load) => ({
	...(await load<typeof import('next/server')>()),
	after: vi.fn(),
}));
vi.mock('@/lib/apiAuth', () => ({ getApiUser: mocks.getApiUser }));
vi.mock('@/lib/inquiryRateLimit', () => ({ assertScopedRateLimit: mocks.assertScopedRateLimit }));
vi.mock('@/features/booking/services/mailSender', () => ({ deliverDueMailQuietly: vi.fn() }));
vi.mock('@/features/booking/services/guestService', () => ({
	requestBooking: mocks.requestBooking,
	changeOwnBooking: mocks.changeOwnBooking,
	getAvailability: mocks.getAvailability,
	getGuestBookings: mocks.getGuestBookings,
}));
vi.mock('@/features/booking/services/ownerService', () => ({
	assertOwner: mocks.assertOwner,
	openSchedule: mocks.openSchedule,
	setAccepting: mocks.setAccepting,
	decideBooking: mocks.decideBooking,
}));
vi.mock('@/features/booking/services/overviewService', () => ({ getOverview: mocks.getOverview }));
vi.mock('@/features/booking/services/windowService', () => ({ addWindow: mocks.addWindow }));

import { PATCH as decide } from '@/app/api/admin/booking/appointments/[id]/route';
import { GET as overview, PATCH as pause, POST as open } from '@/app/api/admin/booking/route';
import { POST as draw } from '@/app/api/admin/booking/windows/route';

import { GET as availability } from './availability/route';
import { GET as mine } from './mine/route';
import { PATCH as change } from './requests/[id]/route';
import { POST as request } from './requests/route';

const SLOT = 30 * 60_000;
const START = 60_000 * SLOT;
const student = { id: 'u1', email: 'u1@example.com', name: 'Lan', role: 'student' };
const admin = { ...student, id: 'a1', role: 'admin' };

const body = () => ({
	idempotencyKey: randomUUID(),
	start: START,
	end: START + 3 * SLOT,
	mode: 'ONLINE',
	note: '  Chào anh\u0007\r\nEm là Lan  ',
});

function write(
	payload: unknown,
	headers: Record<string, string> = {},
	method = 'POST',
): NextRequest {
	return new NextRequest('http://localhost:3000/api/booking/requests', {
		method,
		headers: {
			host: 'localhost:3000',
			origin: 'http://localhost:3000',
			'content-type': 'application/json',
			...headers,
		},
		body: typeof payload === 'string' ? payload : JSON.stringify(payload),
	});
}
const params = { params: Promise.resolve({ id: 'b1' }) };

beforeEach(() => {
	vi.clearAllMocks();
	mocks.getApiUser.mockResolvedValue(student);
	mocks.requestBooking.mockResolvedValue({ booking: { id: 'b1' }, created: true });
	mocks.assertScopedRateLimit.mockResolvedValue(undefined);
	mocks.assertOwner.mockResolvedValue(undefined);
});

describe('asking for a time over HTTP', () => {
	it('needs a signed-in account with an id', async () => {
		mocks.getApiUser.mockResolvedValueOnce(null);
		expect((await request(write(body()))).status).toBe(401);
		mocks.getApiUser.mockResolvedValueOnce({ ...student, id: '' });
		const stale = await request(write(body()));
		expect(stale.status).toBe(401);
		expect((await stale.json()).code).toBe('STALE_SESSION');
		expect(mocks.requestBooking).not.toHaveBeenCalled();
	});

	it('takes the guest from the session and cleans the note', async () => {
		const response = await request(write(body()));
		expect(response.status).toBe(201);
		expect(response.headers.get('cache-control')).toBe('private, no-store');
		expect(mocks.requestBooking).toHaveBeenCalledWith(
			{ id: 'u1', email: 'u1@example.com', name: 'Lan' },
			expect.objectContaining({ note: 'Chào anh \nEm là Lan', suggestedPlace: null }),
		);
	});

	it('answers 200, not 201, to a repeat', async () => {
		mocks.requestBooking.mockResolvedValueOnce({ booking: { id: 'b1' }, created: false });
		expect((await request(write(body()))).status).toBe(200);
	});

	it.each([
		['another site', { origin: 'https://evil.example' }, 403],
		['a cross-site fetch', { 'sec-fetch-site': 'cross-site' }, 403],
		['a sandboxed frame', { origin: 'null' }, 403],
		['a form post', { 'content-type': 'text/plain' }, 415],
	])('refuses %s', async (_name, headers, status) => {
		expect((await request(write(body(), headers))).status).toBe(status);
		expect(mocks.requestBooking).not.toHaveBeenCalled();
	});

	it.each([
		['broken JSON', '{', 400],
		['a huge body', { ...body(), note: 'x'.repeat(9_000) }, 413],
		['a long note', { ...body(), note: 'x'.repeat(401) }, 400],
		['an odd minute', { ...body(), start: START + 1 }, 400],
		['an unknown way to meet', { ...body(), mode: 'PHONE' }, 400],
		['someone else’s email', { ...body(), email: 'b@example.com' }, 400],
	])('refuses %s', async (_name, payload, status) => {
		expect((await request(write(payload))).status).toBe(status);
		expect(mocks.requestBooking).not.toHaveBeenCalled();
	});

	it('takes a note of exactly 400 characters', async () => {
		expect((await request(write({ ...body(), note: 'ệ'.repeat(400) }))).status).toBe(201);
	});

	it('stops at the write limit, counted per account', async () => {
		mocks.assertScopedRateLimit.mockRejectedValueOnce(
			new AppError('Chậm lại', 429, 'RATE_LIMITED'),
		);
		expect((await request(write(body()))).status).toBe(429);
		expect(mocks.assertScopedRateLimit.mock.calls[0][1]).toBe('booking-write:u1');
		expect(mocks.requestBooking).not.toHaveBeenCalled();
	});

	it('changes only through a known action', async () => {
		const move = { action: 'move', version: 1, start: START, end: START + SLOT };
		mocks.changeOwnBooking.mockResolvedValue({ id: 'b1' });
		expect((await change(write(move, {}, 'PATCH'), params)).status).toBe(200);
		expect(mocks.changeOwnBooking).toHaveBeenCalledWith('u1', 'b1', move);
		expect(
			(await change(write({ action: 'approve', version: 1 }, {}, 'PATCH'), params)).status,
		).toBe(400);
	});
});

describe('reading', () => {
	it('shows free time to anyone and keeps it out of caches', async () => {
		mocks.getApiUser.mockResolvedValue(null);
		mocks.getAvailability.mockResolvedValue({ slots: [] });
		const response = await availability(
			new NextRequest('http://localhost:3000/api/booking/availability?moving=1'),
		);
		expect(response.status).toBe(200);
		expect(response.headers.get('cache-control')).toBe('private, no-store');
		expect(mocks.getAvailability).toHaveBeenCalledWith({ movingUserId: undefined });
		expect((await mine(new NextRequest('http://localhost:3000/api/booking/mine'))).status).toBe(
			401,
		);
	});
});

describe('the owner’s side', () => {
	const asAdmin = [
		['overview', () => overview(new NextRequest('http://localhost:3000/api/admin/booking'))],
		['open', () => open(write({}))],
		['pause', () => pause(write({ accepting: false }, {}, 'PATCH'))],
		['draw', () => draw(write({ start: START, end: START + SLOT }))],
		['decide', () => decide(write({ action: 'approve', version: 1 }, {}, 'PATCH'), params)],
	] as const;

	it.each(asAdmin)('%s is closed to students and lecturers', async (_name, run) => {
		for (const role of ['student', 'lecturer']) {
			mocks.getApiUser.mockResolvedValueOnce({ ...student, role });
			expect((await run()).status).toBe(403);
		}
		expect(mocks.getOverview).not.toHaveBeenCalled();
	});

	it.each(asAdmin.slice(1))('%s is closed to an admin who does not own it', async (_name, run) => {
		mocks.getApiUser.mockResolvedValue(admin);
		mocks.assertOwner.mockRejectedValue(new AppError('Không phải chủ lịch', 403, 'NOT_OWNER'));
		expect((await run()).status).toBe(403);
		for (const act of [
			mocks.openSchedule,
			mocks.setAccepting,
			mocks.addWindow,
			mocks.decideBooking,
		]) {
			expect(act).not.toHaveBeenCalled();
		}
	});

	it('refuses another site’s page even with an admin cookie', async () => {
		mocks.getApiUser.mockResolvedValue(admin);
		const response = await decide(
			write({ action: 'approve', version: 1 }, { origin: 'https://evil.example' }, 'PATCH'),
			params,
		);
		expect(response.status).toBe(403);
		expect(mocks.decideBooking).not.toHaveBeenCalled();
	});

	it('shows the week a date falls in and refuses a date that does not exist', async () => {
		mocks.getApiUser.mockResolvedValue(admin);
		mocks.getOverview.mockResolvedValue({});
		const get = (week: string) =>
			overview(new NextRequest(`http://localhost:3000/api/admin/booking?week=${week}`));
		expect((await get('2027-01-17')).status).toBe(200);
		expect(mocks.getOverview).toHaveBeenCalledWith('a1', '2027-01-11');
		expect((await get('2027-02-30')).status).toBe(400);
	});
});
