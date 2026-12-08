'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

import { StudioButton, StudioField, StudioInput } from '@/components/myclass/admin/studio';
import { AdminApiError, teachingApi } from '@/components/teaching/admin/api';
import type { AdminRecallClosure } from '@/features/active-recall/closureTime';
import { formatVnTime, isoToVnInput, vnInputToIso } from '@/features/active-recall/closureTime';

function statusText(closure: AdminRecallClosure) {
	const { closedFrom, closedUntil, closedNow } = closure;
	if (closedNow) {
		return closedUntil
			? `Đang đóng · tự mở lại lúc ${formatVnTime(closedUntil)}`
			: 'Đang đóng · chưa hẹn giờ mở lại';
	}
	if (closedFrom && (!closedUntil || new Date(closedUntil) > new Date())) {
		return closedUntil
			? `Đang mở · hẹn đóng lúc ${formatVnTime(closedFrom)}, mở lại lúc ${formatVnTime(closedUntil)}`
			: `Đang mở · hẹn đóng lúc ${formatVnTime(closedFrom)}`;
	}
	return 'Đang mở';
}

/** Course-wide schedule that hides every Active Recall link (all classes) for a time window. */
export function RecallClosurePanel({
	courseId,
	initial,
}: {
	courseId: string;
	initial: AdminRecallClosure;
}) {
	const router = useRouter();
	const [closure, setClosure] = useState(initial);
	const [from, setFrom] = useState(isoToVnInput(initial.closedFrom));
	const [until, setUntil] = useState(isoToVnInput(initial.closedUntil));
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState('');
	const hasSchedule = Boolean(closure.closedFrom || closure.closedUntil);

	async function save(closedFrom: string | null, closedUntil: string | null) {
		setBusy(true);
		setError('');
		try {
			const saved = await teachingApi<AdminRecallClosure>(
				`/api/admin/teaching/courses/${courseId}/recall-closure`,
				{ method: 'PUT', body: JSON.stringify({ closedFrom, closedUntil }) },
			);
			setClosure(saved);
			setFrom(isoToVnInput(saved.closedFrom));
			setUntil(isoToVnInput(saved.closedUntil));
			router.refresh();
		} catch (caught) {
			setError(caught instanceof AdminApiError ? caught.message : 'Không lưu được lịch đóng');
		} finally {
			setBusy(false);
		}
	}

	function submit() {
		const closedFrom = from ? vnInputToIso(from) : null;
		const closedUntil = until ? vnInputToIso(until) : null;
		if ((from && !closedFrom) || (until && !closedUntil)) {
			setError('Thời gian chưa hợp lệ');
			return;
		}
		if (!closedFrom && !closedUntil) {
			setError('Chọn ít nhất giờ đóng hoặc giờ mở lại');
			return;
		}
		if (closedUntil && new Date(closedUntil) <= new Date()) {
			setError('Giờ mở lại đã qua');
			return;
		}
		if (closedFrom && closedUntil && new Date(closedUntil) <= new Date(closedFrom)) {
			setError('Giờ mở lại phải sau giờ đóng');
			return;
		}
		void save(closedFrom, closedUntil);
	}

	return (
		<section
			aria-label="Hẹn giờ đóng ôn tập"
			className="rounded-[var(--mc-r)] border border-border bg-surface px-4 py-3"
		>
			<div className="flex flex-wrap items-start justify-between gap-2">
				<div>
					<h2 className="font-semibold text-ink">Hẹn giờ đóng ôn tập</h2>
					<p className="mt-1 text-sm text-ink-secondary">
						Trong khoảng này, mọi link ôn tập của môn và của tất cả các lớp đều bị khóa (bộ thẻ,
						Test yourself, Case Study, thư). Giờ Việt Nam.
					</p>
				</div>
				<p
					data-testid="recall-closure-status"
					className={`text-sm font-semibold ${closure.closedNow ? 'text-error' : 'text-ink'}`}
				>
					{statusText(closure)}
				</p>
			</div>
			<div className="mt-3 grid gap-3 sm:grid-cols-2">
				<StudioField label="Đóng từ" hint="Để trống: đóng ngay khi lưu.">
					<StudioInput
						type="datetime-local"
						value={from}
						onChange={(event) => setFrom(event.target.value)}
						disabled={busy}
					/>
				</StudioField>
				<StudioField label="Tự mở lại lúc" hint="Để trống: đóng tới khi bấm Mở lại ngay.">
					<StudioInput
						type="datetime-local"
						value={until}
						onChange={(event) => setUntil(event.target.value)}
						disabled={busy}
					/>
				</StudioField>
			</div>
			{error ? (
				<p role="alert" className="mt-2 text-sm font-semibold text-error">
					{error}
				</p>
			) : null}
			<div className="mt-3 flex flex-wrap gap-2">
				<StudioButton onClick={submit} disabled={busy}>
					Lưu lịch đóng
				</StudioButton>
				{hasSchedule ? (
					<StudioButton variant="secondary" onClick={() => void save(null, null)} disabled={busy}>
						Mở lại ngay
					</StudioButton>
				) : null}
			</div>
		</section>
	);
}
