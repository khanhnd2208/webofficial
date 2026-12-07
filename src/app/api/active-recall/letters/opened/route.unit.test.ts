import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from './route';

const mocks = vi.hoisted(() => ({
	user: vi.fn(),
	jar: { get: vi.fn(), set: vi.fn() },
	limiter: vi.fn(),
	record: vi.fn(),
}));
vi.mock('@/config/site', () => ({ SITE_ORIGIN: 'https://toiladuykhanh.com' }));
vi.mock('next/headers', () => ({ cookies: async () => mocks.jar }));
vi.mock('@/lib/apiAuth', () => ({ getApiUser: mocks.user }));
vi.mock('@/lib/inquiryRateLimit', () => ({ assertScopedRateLimit: mocks.limiter }));
vi.mock('@/features/active-recall/analytics/collection', () => ({
	recallVisitorHash: () => 'hashed-cookie',
}));
vi.mock('@/features/active-recall/letters/opens', async (load) => ({
	...(await load<typeof import('@/features/active-recall/letters/opens')>()),
	recordRecallLetterOpens: mocks.record,
}));

const context = { params: Promise.resolve({}) };
const body = { letterIds: ['letter-1'], classSlug: 'lop-a', before: true };
function send(data: unknown, origin = 'http://localhost:3000') {
	return POST(
		new NextRequest('http://localhost:3000/api/active-recall/letters/opened', {
			method: 'POST',
			headers: { origin, 'content-type': 'application/json' },
			body: JSON.stringify(data),
		}),
		context,
	);
}

beforeEach(() => {
	vi.clearAllMocks();
	mocks.user.mockResolvedValue(null);
	mocks.jar.get.mockReturnValue(undefined);
	mocks.record.mockResolvedValue({ recorded: 1 });
});

describe('POST /api/active-recall/letters/opened', () => {
	it('records the open against the hashed anonymous cookie', async () => {
		const response = await send(body);
		expect(response.status).toBe(200);
		expect(response.headers.get('cache-control')).toBe('no-store');
		expect(mocks.jar.set).toHaveBeenCalledWith(
			'recall_visitor',
			expect.any(String),
			expect.objectContaining({ httpOnly: true }),
		);
		expect(mocks.record).toHaveBeenCalledWith('hashed-cookie', body);
	});

	it('does not count the lecturer', async () => {
		mocks.user.mockResolvedValue({ id: 'admin', role: 'admin' });
		const response = await send(body);
		expect((await response.json()).data).toEqual({ excluded: true });
		expect(mocks.record).not.toHaveBeenCalled();
	});

	it('rejects other sites and malformed reports', async () => {
		expect((await send(body, 'https://foreign.example')).status).toBe(403);
		expect((await send({ ...body, letterIds: [] })).status).toBe(400);
		expect((await send({ ...body, letterIds: Array(21).fill('x') })).status).toBe(400);
		expect((await send({ ...body, extra: 1 })).status).toBe(400);
		expect(mocks.record).not.toHaveBeenCalled();
	});
});
