import type { Metadata } from 'next';
import { connection } from 'next/server';

import NotFoundPanel from '@/components/site/NotFoundPanel';

export const metadata: Metadata = {
	title: 'Không tìm thấy trang',
};

/**
 * Rendered per request: a prerendered 404 is built at `/_not-found`, so its header would not match
 * the address the visitor is really on.
 */
export default async function NotFound() {
	await connection();
	return <NotFoundPanel />;
}
