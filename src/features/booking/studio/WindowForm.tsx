'use client';

import { useId, useState, type FormEvent } from 'react';

import { AdminButton } from '@/components/admin/AdminPrimitives';

import { MAX_REPEAT_WEEKS, type Span } from '../domain/rules';
import { atTime, clock, dayKey, minutesLabel, SLOT_MINUTES } from '../domain/time';
import styles from './studio.module.css';

const TIMES = Array.from({ length: (24 * 60) / SLOT_MINUTES + 1 }, (_, index) =>
	minutesLabel(index * SLOT_MINUTES),
);

/** Date, from, to: the same fields to add free time and to change it. */
export default function WindowForm({
	span,
	existing,
	blocked,
	busy,
	problem,
	onSave,
	onRemove,
}: {
	span: Span;
	existing: boolean;
	blocked?: boolean;
	busy: boolean;
	problem: string | null;
	onSave: (span: Span, weeks: number) => void;
	onRemove: (following: boolean) => void;
}) {
	const id = useId();
	const [day, setDay] = useState(dayKey(span.start));
	const [from, setFrom] = useState(clock(span.start));
	const [to, setTo] = useState(clock(span.end) === '00:00' ? '24:00' : clock(span.end));
	const [weeks, setWeeks] = useState(1);

	const start = atTime(day, from);
	const end = atTime(day, to);
	const valid = start !== null && end !== null && start < end;

	function save(event: FormEvent) {
		event.preventDefault();
		if (valid && !busy) onSave({ start, end }, weeks);
	}

	return (
		<form className={styles.form} onSubmit={save}>
			{blocked ? (
				<p>Khách không thể đặt giờ bận, kể cả khi bạn mở giờ trống trùng với khoảng này.</p>
			) : null}
			<div className={styles.field}>
				<label htmlFor={`${id}-day`}>Ngày</label>
				<input
					id={`${id}-day`}
					type="date"
					value={day}
					required
					onChange={(event) => setDay(event.target.value)}
				/>
			</div>
			<div className={styles.pair}>
				<div className={styles.field}>
					<label htmlFor={`${id}-from`}>Từ</label>
					<select id={`${id}-from`} value={from} onChange={(event) => setFrom(event.target.value)}>
						{TIMES.slice(0, -1).map((time) => (
							<option key={time}>{time}</option>
						))}
					</select>
				</div>
				<div className={styles.field}>
					<label htmlFor={`${id}-to`}>Đến</label>
					<select id={`${id}-to`} value={to} onChange={(event) => setTo(event.target.value)}>
						{TIMES.slice(1).map((time) => (
							<option key={time}>{time}</option>
						))}
					</select>
				</div>
			</div>
			{valid ? null : (
				<p className={styles.problem} role="alert">
					Giờ kết thúc phải sau giờ bắt đầu.
				</p>
			)}
			{existing ? null : (
				<div className={styles.field}>
					<label htmlFor={`${id}-weeks`}>Lặp lại</label>
					<select
						id={`${id}-weeks`}
						value={weeks}
						onChange={(event) => setWeeks(Number(event.target.value))}
					>
						<option value={1}>Chỉ ngày này</option>
						{Array.from({ length: MAX_REPEAT_WEEKS - 1 }, (_, index) => index + 2).map((count) => (
							<option key={count} value={count}>
								Hằng tuần, trong {count} tuần
							</option>
						))}
					</select>
				</div>
			)}
			{problem ? (
				<p className={styles.problem} role="alert">
					{problem}
				</p>
			) : null}
			<AdminButton type="submit" pending={busy} disabled={!valid}>
				{existing ? 'Lưu' : blocked ? 'Chặn giờ này' : 'Mở giờ trống'}
			</AdminButton>
			{existing ? (
				<div className={styles.removal}>
					<p>
						{blocked
							? 'Bỏ giờ bận sẽ mở lại phần giờ trống bị che.'
							: 'Lịch hẹn đã duyệt không bị ảnh hưởng khi bạn bỏ giờ trống.'}
					</p>
					<AdminButton
						type="button"
						tone="secondary"
						pending={busy}
						onClick={() => onRemove(false)}
					>
						Bỏ khung này
					</AdminButton>
					<AdminButton type="button" tone="secondary" pending={busy} onClick={() => onRemove(true)}>
						Bỏ cả các tuần sau
					</AdminButton>
				</div>
			) : null}
		</form>
	);
}
