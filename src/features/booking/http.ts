import 'server-only';

import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';

import { AppError } from '@/lib/appError';
import type { ApiUser } from '@/lib/apiAuth';
import { apiSuccess } from '@/lib/apiUtils';
import { SITE_ORIGIN } from '@/config/site';
import { assertScopedRateLimit } from '@/lib/inquiryRateLimit';
import { parseSchema } from '@/lib/validation/parse';

/** The longest valid body is a 400-character note; this leaves room for escaped Vietnamese. */
const MAX_BODY_BYTES = 8_192;
const WRITES_PER_WINDOW = 20;
/** A whole school can share one address, so reading is limited only against floods. */
const READS_PER_MINUTE = 300;

/** The cookie alone must not be enough: another site's page cannot book or cancel for a visitor. */
function assertSameSite(request: NextRequest): void {
	const site = request.headers.get('sec-fetch-site');
	const origin = request.headers.get('origin');
	const hosts = [request.headers.get('host'), new URL(SITE_ORIGIN).host];
	const foreign =
		(site !== null && site !== 'same-origin') ||
		(origin !== null && !(URL.canParse(origin) && hosts.includes(new URL(origin).host)));
	if (foreign) throw new AppError('Yêu cầu không hợp lệ', 403, 'FORBIDDEN_ORIGIN');
}

/** Checks where a write came from and what it carries, then parses it. */
export async function readWrite<T>(request: NextRequest, schema: z.ZodType<T>): Promise<T> {
	assertSameSite(request);
	if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) {
		throw new AppError('Yêu cầu không hợp lệ', 415, 'UNSUPPORTED_MEDIA_TYPE');
	}
	const tooLarge = () => new AppError('Nội dung gửi lên quá dài', 413, 'BODY_TOO_LARGE');
	if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) throw tooLarge();
	const raw = await request.text();
	if (Buffer.byteLength(raw) > MAX_BODY_BYTES) throw tooLarge();
	let body: unknown;
	try {
		body = JSON.parse(raw);
	} catch {
		throw new AppError('Dữ liệu gửi lên không đúng định dạng.', 400, 'INVALID_JSON');
	}
	return parseSchema(schema, body);
}

/** An old session can lack the id everything here is keyed by. */
export function requireAccount(user: ApiUser): ApiUser {
	if (!user.id || !user.email) {
		throw new AppError('Phiên đăng nhập đã cũ. Bạn đăng nhập lại nhé.', 401, 'STALE_SESSION');
	}
	return user;
}

export function limitWrites(request: NextRequest, user: ApiUser): Promise<void> {
	return assertScopedRateLimit(request, `booking-write:${user.id}`, WRITES_PER_WINDOW);
}

export function limitReads(request: NextRequest): Promise<void> {
	return assertScopedRateLimit(request, 'booking-read', READS_PER_MINUTE, 60_000);
}

export function privateSuccess<T>(data: T, status = 200): NextResponse {
	const response = apiSuccess(data, status);
	response.headers.set('Cache-Control', 'private, no-store');
	return response;
}
