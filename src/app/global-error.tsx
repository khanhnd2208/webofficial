'use client';

import { useEffect } from 'react';

import './globals.css';
import './book-sheet.css';

/** Last resort when the root layout itself fails: the same page of the book, with no header. */
export default function GlobalError({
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
		<html lang="vi">
			<body className="antialiased">
				<title>Đã xảy ra sự cố | Duy Khánh</title>
				<div className="book-desk">
					<main className="book-sheet">
						<div className="book-short">
							<p className="book-kicker">Lỗi hệ thống</p>
							<h1 className="book-title">Đã xảy ra sự cố</h1>
							<p className="book-lead">
								Trang gặp lỗi ngoài dự kiến. Bạn có thể thử lại hoặc quay về trang chủ.
							</p>
							<div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
								<button type="button" onClick={reset} className="book-button">
									Thử lại
								</button>
								{/* A full load: the router may be what failed. */}
								{/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
								<a href="/" className="book-link book-link--quiet">
									Về trang chủ
								</a>
							</div>
							{error.digest ? (
								<p className="book-hint mt-6">Mã tham chiếu: {error.digest}</p>
							) : null}
						</div>
						<span className="book-ribbon" aria-hidden="true" />
					</main>
					<div className="book-window" aria-hidden="true" />
				</div>
			</body>
		</html>
	);
}
