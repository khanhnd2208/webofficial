'use client';

import { useState } from 'react';

import { AdminButton, AdminLink } from '@/components/admin/AdminPrimitives';
import { useAdminConfirm } from '@/components/admin/useAdminConfirm';
import { adminFetch } from '@/lib/admin/client';

type Props = {
	id: string;
	slug: string;
	title: string;
	isPublished: boolean;
};

export default function AdminPostActions({ id, slug, title, isPublished }: Props) {
	const [status, setStatus] = useState<'idle' | 'deleting' | 'error'>('idle');
	const [error, setError] = useState<string>('');
	const { confirm, dialog } = useAdminConfirm();

	async function onDelete() {
		const ok = await confirm({
			title: 'Xoá bài viết',
			description: `Xoá bài viết “${title}”? Không hoàn tác được.`,
			confirmLabel: 'Xoá',
		});
		if (!ok) return;

		setStatus('deleting');
		setError('');
		try {
			await adminFetch(`/api/admin/posts/${id}`, { method: 'DELETE' });
			window.location.reload();
		} catch (e) {
			setStatus('error');
			setError(e instanceof Error ? e.message : 'Unknown error');
		}
	}

	return (
		<div className="flex flex-wrap items-center gap-1.5">
			<AdminLink href={`/admin/posts/${id}/edit`} tone="secondary" size="sm">
				Sửa
			</AdminLink>
			{isPublished ? (
				<AdminLink href={`/bai-viet/${slug}`} tone="quiet" size="sm">
					Xem
				</AdminLink>
			) : null}
			<AdminButton
				type="button"
				tone="danger"
				size="sm"
				onClick={onDelete}
				pending={status === 'deleting'}
			>
				{status === 'deleting' ? 'Đang xoá…' : 'Xoá'}
			</AdminButton>
			{status === 'error' ? <span className="text-xs text-error">{error}</span> : null}
			{dialog}
		</div>
	);
}
