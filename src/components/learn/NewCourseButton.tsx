'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { AdminButton } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { routes } from '@/config/routes';
import type { LearnCourseMeta } from '@/features/learn/types';
import { adminFetch } from '@/lib/admin/client';

export default function NewCourseButton() {
	const router = useRouter();
	const [open, setOpen] = useState(false);
	const [title, setTitle] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function create(event: React.FormEvent) {
		event.preventDefault();
		if (!title.trim()) return;
		setBusy(true);
		setError(null);
		try {
			const course = await adminFetch<LearnCourseMeta>('/api/admin/learn/courses', {
				method: 'POST',
				body: JSON.stringify({ title }),
			});
			router.push(routes.learnStudio(course.slug));
		} catch (err) {
			setError(err instanceof Error ? err.message : 'Không tạo được khóa học');
			setBusy(false);
		}
	}

	if (!open) {
		return (
			<AdminButton type="button" icon="plus" size="sm" onClick={() => setOpen(true)}>
				Tạo khóa học
			</AdminButton>
		);
	}

	return (
		<form onSubmit={create} className="flex w-full max-w-md flex-col gap-2 sm:w-auto">
			<div className="flex gap-2">
				<label className="sr-only" htmlFor="ln-new-course">
					Tên khóa học
				</label>
				<input
					id="ln-new-course"
					autoFocus
					value={title}
					onChange={(event) => setTitle(event.target.value)}
					onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
					placeholder="Tên khóa học"
					className={`${styles.control} min-w-0 flex-1 sm:min-w-64`}
					maxLength={200}
					disabled={busy}
				/>
				<AdminButton type="submit" size="sm" pending={busy} disabled={!title.trim()}>
					{busy ? 'Đang tạo…' : 'Tạo'}
				</AdminButton>
				<AdminButton
					type="button"
					tone="quiet"
					size="sm"
					disabled={busy}
					onClick={() => setOpen(false)}
				>
					Hủy
				</AdminButton>
			</div>
			{error ? (
				<p role="alert" className="text-xs text-error">
					{error}
				</p>
			) : null}
		</form>
	);
}
