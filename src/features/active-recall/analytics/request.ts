import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import type { NextRequest, NextResponse } from 'next/server';

export type RecallRouteHandler = (
	request: NextRequest,
	context: { params: Promise<Record<string, string>> },
) => Promise<NextResponse>;
import type { ZodType } from 'zod';
import { AppError } from '@/lib/appError';
import { SITE_ORIGIN } from '@/config/site';
import { getApiUser } from '@/lib/apiAuth';
import { assertScopedRateLimit } from '@/lib/inquiryRateLimit';
import { parseSchema } from '@/lib/validation/parse';
import { recallVisitorHash } from './collection';

export const RECALL_COOKIE = 'recall_visitor';
function sameOrigin(request: NextRequest) {
	const origin = request.headers.get('origin');
	// The canonical public origin is configured, never inferred from forwarded
	// headers: Next.js behind Nginx constructs its URL with the internal listener.
	if (origin === SITE_ORIGIN || origin === request.nextUrl.origin) return true;
	if (!origin) return false;
	try {
		const parsed = new URL(origin);
		const loopback = ['localhost', '127.0.0.1', '[::1]'];
		return (
			loopback.includes(request.nextUrl.hostname) &&
			loopback.includes(parsed.hostname) &&
			parsed.origin === origin &&
			parsed.host === request.headers.get('host')
		);
	} catch {
		return false;
	}
}
export async function recallRequest<T>(request: NextRequest, schema: ZodType<T>, begin: boolean) {
	if (!sameOrigin(request) || request.headers.get('sec-fetch-site') === 'cross-site')
		throw new AppError('Nguồn yêu cầu không hợp lệ', 403);
	if (Number(request.headers.get('content-length') || 0) > 4096)
		throw new AppError('Yêu cầu quá lớn', 413);
	const raw = await request.text();
	if (new TextEncoder().encode(raw).length > 4096) throw new AppError('Yêu cầu quá lớn', 413);
	let body: unknown;
	try {
		body = JSON.parse(raw);
	} catch {
		throw new AppError('Dữ liệu không hợp lệ', 400);
	}
	const input = parseSchema(schema, body);
	// Admins and lecturers are not learners, so their visits stay out of the statistics.
	const role = (await getApiUser(request))?.role;
	if (role === 'admin' || role === 'lecturer') return { excluded: true as const, input };
	await assertScopedRateLimit(
		request,
		begin ? 'recall-begin' : 'recall-heartbeat',
		begin ? 120 : 600,
		60_000,
	);
	const jar = await cookies();
	let cookie = jar.get(RECALL_COOKIE)?.value;
	if (
		!cookie ||
		!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(cookie)
	) {
		if (!begin) throw new AppError('Không tìm thấy khách ẩn danh', 403);
		cookie = randomUUID();
		jar.set(RECALL_COOKIE, cookie, {
			httpOnly: true,
			secure: process.env.NODE_ENV === 'production',
			sameSite: 'lax',
			path: '/',
			maxAge: 365 * 24 * 60 * 60,
		});
	}
	return { excluded: false as const, visitorId: recallVisitorHash(cookie), input };
}
