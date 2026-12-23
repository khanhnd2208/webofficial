'use client';

import Link from 'next/link';
import { useEffect } from 'react';

import BookSheet from '@/components/site/BookSheet';
import { routes } from '@/config/routes';

export default function MySpaceError({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	useEffect(() => {
		console.error('[my-space]', error);
	}, [error]);

	return (
		<BookSheet withHeader>
			<div className="book-short">
				<p className="book-kicker">Học tập</p>
				<h1 className="book-title">Không tải được nội dung</h1>
				<p className="book-lead">Thử lại, hoặc quay về trang chủ.</p>
				<div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
					<button type="button" onClick={reset} className="book-button">
						Thử lại
					</button>
					<Link href={routes.home} className="book-link book-link--quiet">
						Về trang chủ
					</Link>
				</div>
			</div>
		</BookSheet>
	);
}
