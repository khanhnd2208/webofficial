import { type NextRequest, NextResponse } from 'next/server';

export function proxy(request: NextRequest) {
	const pathname = request.nextUrl.pathname;

	if (
		pathname.startsWith('/admin') ||
		pathname.startsWith('/my-space/teaching') ||
		pathname.startsWith('/my-space/courses') ||
		pathname.startsWith('/khoa-hoc')
	) {
		// Layouts read this to send a signed-out visitor back to the exact page (and the URL
		// spelling) they opened. It has to be a request header for `headers()` to see it.
		const requestHeaders = new Headers(request.headers);
		requestHeaders.set('x-pathname', `${pathname}${request.nextUrl.search}`);
		return NextResponse.next({ request: { headers: requestHeaders } });
	}
	return NextResponse.next();
}

export const config = {
	matcher: [
		'/admin',
		'/admin/:path*',
		'/my-space/teaching',
		'/my-space/teaching/:path*',
		'/my-space/courses',
		'/my-space/courses/:path*',
		'/khoa-hoc',
		'/khoa-hoc/:path*',
	],
};
