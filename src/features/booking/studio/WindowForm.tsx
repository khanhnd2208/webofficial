'use client';

import { useId, useState, type FormEvent } from 'react';

import { AdminButton } from '@/components/admin/AdminPrimitives';

import { bookableSpan, MAX_REPEAT_WEEKS, OWNER_HORIZON_DAYS, type Span } from '../domain/rules';
import {
	addDays,
	dayLabel,
	durationLabel,
	minutesBetween,
	atTime,
	clock,
	dayKey,
	minutesLabel,
	SLOT_MINUTES,
} from '../domain/time';
import styles from './studio.module.css';

const TIMES = Array.from({ length: (24 * 60) / SLOT_MINUTES + 1 }, (_, index) =>
	minutesLabel(index * SLOT_MINUTES),
);

/** Date, from, to: the same fields to add free time and to change it. */
export default function WindowForm({
	span,
	now,
	onKindChange,
	existing,
	blocked,
	busy,
	problem,
	onSave,
	onRemove,
}: {
	span: Span;
	now: number;
	onKindChange: (blocked: boolean) => void;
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
	const last = start === null ? null : addDays(day, (weeks - 1) * 7);
	const limits = bookableSpan(now);
	const error =
		start === null || end === null || start >= end
			? 'Giờ kết thúc phải sau giờ bắt đầu.'
			: end <= now
				? 'Khoảng giờ này đã qua. Hãy chọn giờ khác.'
				: last && last >= addDays(dayKey(now), OWNER_HORIZON_DAYS)
					? 'Lần cuối vượt giới hạn 180 ngày. Hãy giảm số tuần.'
					: null;
	const valid = start !== null && end !== null && !error;
	function moveStart(value: string) {
		const before = TIMES.indexOf(from);
		const after = TIMES.indexOf(value);
		const length = Math.max(1, TIMES.indexOf(to) - before);
		setFrom(value);
		setTo(TIMES[Math.min(TIMES.length - 1, after + length)]);
	}

	function save(event: FormEvent) {
		event.preventDefault();
		if (valid && !busy) onSave({ start, end }, weeks);
	}

	return (
		<form className={styles.form} onSubmit={save}>
			{!existing ? (
				<div className={styles.kind} role="group" aria-label="Loại khung giờ">
					<button type="button" aria-pressed={!blocked} onClick={() => onKindChange(false)}>
						Giờ trống
					</button>
					<button type="button" aria-pressed={!!blocked} onClick={() => onKindChange(true)}>
						Giờ bận
					</button>
				</div>
			) : null}
			{blocked ? (
				<p>Khách không thể đặt giờ bận, kể cả khi bạn mở giờ trống trùng với khoảng này.</p>
			) : null}
			<div className={styles.field}>
				<label htmlFor={`${id}-day`}>Ngày</label>
				<input
					id={`${id}-day`}
					type="date"
					min={dayKey(now)}
					max={addDays(dayKey(now), OWNER_HORIZON_DAYS - 1)}
					value={day}
					required
					onChange={(event) => setDay(event.target.value)}
				/>
			</div>
			<div className={styles.pair}>
				<div className={styles.field}>
					<label htmlFor={`${id}-from`}>Từ</label>
					<select
						id={`${id}-from`}
						value={from}
						onChange={(event) => moveStart(event.target.value)}
					>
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
					{error}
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
			{valid && last ? (
				<div className={styles.preview} aria-live="polite">
					<strong>
						{dayLabel(day)} · {durationLabel(minutesBetween(start, end))}
					</strong>
					{weeks > 1 ? (
						<p>
							{weeks} lần, mỗi tuần một lần · Kết thúc {dayLabel(last, { year: true })}
						</p>
					) : null}
					{!blocked && start < limits.start ? (
						<p>
							Khách chỉ đặt được trước ít nhất 4 giờ.{' '}
							{end <= limits.start
								? 'Lần này sẽ không hiện với khách.'
								: 'Phần quá sát giờ sẽ bị ẩn.'}
						</p>
					) : null}
					{!blocked && start >= limits.end ? (
						<p>Khách sẽ thấy khung này khi còn trong 28 ngày tới.</p>
					) : null}
				</div>
			) : null}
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
