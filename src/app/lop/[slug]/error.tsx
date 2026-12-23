'use client';

import { useEffect } from 'react';

import BookSheet from '@/components/site/BookSheet';

export default function PublicClassError({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	useEffect(() => {
		console.error('[lop]', error);
	}, [error]);

	return (
		<BookSheet withHeader>
			<div className="book-short">
				<p className="book-kicker">Lớp học</p>
				<h1 className="book-title">Không tải được bảng lớp</h1>
				<p className="book-lead">
					Có lỗi khi mở trang công khai. Thử lại hoặc hỏi giảng viên đường dẫn mới.
				</p>
				<button type="button" onClick={reset} className="book-button mt-9">
					Thử lại
				</button>
			</div>
		</BookSheet>
	);
}
