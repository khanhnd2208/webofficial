'use client';

import { useEffect } from 'react';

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
		<main className="flex min-h-svh flex-col items-center justify-center bg-canvas px-6 text-center text-ink">
			<p className="editorial-label">Bảng lớp</p>
			<h1 className="mt-4 font-display text-title-1 font-medium tracking-tight text-ink">
				Không tải được bảng lớp
			</h1>
			<p className="mt-3 max-w-sm text-body text-ink-secondary">
				Có lỗi khi mở trang công khai. Thử lại hoặc hỏi giảng viên đường dẫn mới.
			</p>
			<button type="button" onClick={reset} className="editorial-button editorial-button-dark mt-8">
				Thử lại
			</button>
		</main>
	);
}
