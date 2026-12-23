'use client';

import { useEffect } from 'react';
import Link from 'next/link';

import BookSheet from '@/components/site/BookSheet';
import { routes } from '@/config/routes';

export default function Error({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	useEffect(() => {
		console.error(error);
	}, [error]);

	return (
		<BookSheet withHeader>
			<div className="book-short">
				<p className="book-kicker">Đã xảy ra lỗi</p>
				<h1 className="book-title">Không tải được trang này</h1>
				<p className="book-lead">
					Vui lòng thử lại. Nếu lỗi vẫn tiếp diễn, bạn có thể về trang chủ để chọn một trang khác.
				</p>
				<div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
					<button type="button" onClick={reset} className="book-button">
						Thử lại
					</button>
					<Link href={routes.home} className="book-link book-link--quiet">
						Về trang chủ
					</Link>
				</div>
				{error.digest ? <p className="book-hint mt-6">Mã tham chiếu: {error.digest}</p> : null}
			</div>
		</BookSheet>
	);
}
