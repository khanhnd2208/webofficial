'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';

import { StudioButton, StudioField, StudioInput } from '@/components/myclass/admin/studio';
import { teachingApi } from '@/components/teaching/admin/api';
import type { TeachingTutorialRecord } from '@/features/teaching/types';

export function SessionsWorkspace({
	classId,
	tutorials,
}: {
	classId: string;
	tutorials: TeachingTutorialRecord[];
}) {
	const router = useRouter();
	const [code, setCode] = useState('');
	const [name, setName] = useState('');
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');

	async function addTutorial(event: React.FormEvent) {
		event.preventDefault();
		if (busy) return;
		setBusy(true);
		setError('');
		try {
			await teachingApi(`/api/admin/teaching/classes/${classId}/tutorials`, {
				method: 'POST',
				body: JSON.stringify({ code, name: name || code }),
			});
			setCode('');
			setName('');
			router.refresh();
		} catch (cause) {
			setError(cause instanceof Error ? cause.message : 'Không thể thêm tutorial');
		} finally {
			setBusy(false);
		}
	}

	return (
		<section className="mc-surface space-y-4 p-5" aria-label="Quản lý tutorial">
			<div className="flex items-center justify-between gap-2">
				<div>
					<h2 className="text-base font-semibold text-ink">Tutorial</h2>
					<p className="mt-0.5 text-xs text-ink-secondary">
						Ngày học và chốt buổi thao tác trực tiếp trên bảng Điểm danh.
					</p>
				</div>
				<span className="teaching-count shrink-0 whitespace-nowrap rounded-md bg-surface-sunken px-2 py-0.5">
					{tutorials.length} nhóm
				</span>
			</div>

			{tutorials.length > 0 ? (
				<ul className="divide-y divide-mc-rule rounded-lg border border-mc-rule bg-paper">
					{tutorials.map((tutorial) => (
						<li
							key={tutorial.id}
							className="flex items-center justify-between gap-2 px-3 py-2.5 text-sm"
						>
							<div className="min-w-0">
								<span className="font-mono text-xs font-bold text-accent">{tutorial.code}</span>
								<p className="truncate text-xs font-medium text-ink">{tutorial.name}</p>
							</div>
							<span className="shrink-0 rounded-full bg-surface-sunken px-2 py-0.5 text-xs font-medium text-ink-secondary tabular-nums">
								{tutorial.studentCount} SV
							</span>
						</li>
					))}
				</ul>
			) : (
				<p className="rounded-lg bg-surface-sunken px-3 py-2.5 text-xs text-ink-secondary">
					Chưa có tutorial nào.
				</p>
			)}

			<form className="grid gap-3 border-t border-mc-rule pt-4" onSubmit={addTutorial}>
				<p className="text-xs font-semibold text-ink">Thêm tutorial mới</p>
				<StudioField label="Mã tutorial">
					<StudioInput
						required
						value={code}
						onChange={(event) => setCode(event.target.value)}
						placeholder="T01"
					/>
				</StudioField>
				<StudioField label="Tên tutorial">
					<StudioInput
						value={name}
						onChange={(event) => setName(event.target.value)}
						placeholder="Nhóm 01"
					/>
				</StudioField>
				{error ? (
					<p className="text-xs font-medium text-error" role="alert">
						{error}
					</p>
				) : null}
				<StudioButton type="submit" disabled={busy || !code.trim()}>
					{busy ? 'Đang thêm…' : 'Thêm tutorial'}
				</StudioButton>
			</form>
		</section>
	);
}
