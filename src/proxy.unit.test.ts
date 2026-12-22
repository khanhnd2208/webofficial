import { NextRequest } from 'next/server';
import { describe, expect, it } from 'vitest';

import { unstable_doesMiddlewareMatch } from 'next/dist/experimental/testing/server/middleware-testing-utils';

import { config, proxy } from './proxy';

const ORIGIN = 'https://toiladuykhanh.com';

function matches(pathname: string): boolean {
	return unstable_doesMiddlewareMatch({ config, url: pathname });
}

describe('proxy', () => {
	it.each([
		'/admin',
		'/admin/teaching',
		'/my-space/teaching',
		'/my-space/courses/itm',
		'/khoa-hoc/hrm',
	])('hands the pathname of signed-in path %s to the page', (pathname) => {
		expect(matches(pathname)).toBe(true);
		const response = proxy(new NextRequest(new URL(pathname, ORIGIN)));
		expect(response.headers.get('x-middleware-next')).toBe('1');
		// A request header (not a response one), so layouts can read it with headers().
		expect(response.headers.get('x-middleware-request-x-pathname')).toBe(pathname);
		expect(response.headers.get('x-middleware-override-headers')).toContain('x-pathname');
	});

	it.each(['/', '/lop/hrm-101', '/active-recall/hrm', '/api/admin/active-recall'])(
		'stays out of the way on %s',
		(pathname) => {
			expect(matches(pathname)).toBe(false);
		},
	);
});
