'use client';

import { useMemo, useState } from 'react';

import { Icon } from '@/components/ui/Icon';

import { toggleSlot } from '../domain/choice';
import { longestRun, type Span } from '../domain/rules';
import {
	addDays,
	clock,
	dayKey,
	dayLabel,
	dayOfMonth,
	minuteOfDay,
	monthLabel,
	SLOT_MS,
	weekdayShort,
} from '../domain/time';
import type { Availability } from '../types';
import styles from './booking.module.css';

const WEEK = 7;
const PARTS = [
	{ label: 'Sáng', from: 0, to: 12 * 60 },
	{ label: 'Chiều', from: 12 * 60, to: 18 * 60 },
	{ label: 'Tối', from: 18 * 60, to: 24 * 60 },
];

/** Four strips of seven days, then the free half-hours of the day chosen. */
export default function TimePicker({
	availability,
	length,
	setLength,
	choice,
	onChoose,
}: {
	availability: Availability;
	length: number;
	setLength: (value: number) => void;
	choice: Span | null;
	onChoose: (choice: Span | null) => void;
}) {
	const { fromDate, untilDate, slots } = availability;

	const starts = useMemo(() => {
		if (!length) return slots;
		const free = new Set(slots);
		return slots.filter((start) => longestRun(start, free) >= length);
	}, [slots, length]);
	const byDay = useMemo(() => {
		const days = new Map<string, number[]>();
		for (const slot of starts) {
			const key = dayKey(slot);
			days.set(key, [...(days.get(key) ?? []), slot]);
		}
		return days;
	}, [starts]);
	const days = useMemo(() => {
		const all: string[] = [];
		for (let day = fromDate; day < untilDate; day = addDays(day, 1)) all.push(day);
		return all;
	}, [fromDate, untilDate]);

	const [picked, setPicked] = useState<string | null>(choice ? dayKey(choice.start) : null);
	const [turned, setTurned] = useState<number | null>(null);
	const lastWeek = Math.max(0, Math.ceil(days.length / WEEK) - 1);
	const first = byDay.keys().next().value ?? fromDate;
	const anchor = picked && byDay.has(picked) ? picked : first;
	const week = Math.min(turned ?? Math.floor(Math.max(0, days.indexOf(anchor)) / WEEK), lastWeek);
	const strip = days.slice(week * WEEK, week * WEEK + WEEK);
	const day = strip.includes(anchor) ? anchor : strip.find((key) => byDay.has(key));
	const free = day ? (byDay.get(day) ?? []) : [];
	function resetWeek(target: number | null) {
		setTurned(target);
		setPicked(null);
		if (choice) onChoose(null);
	}
	function duration(next: number) {
		if (next === length) return;
		setLength(next);
		setTurned(null);
		if (day) setPicked(day);
		if (choice && next) {
			const fits = longestRun(choice.start, new Set(slots)) >= next;
			onChoose(fits ? { start: choice.start, end: choice.start + next * SLOT_MS } : null);
		}
	}
	return (
		<>
			<div className={styles.duration} role="group" aria-label="Thời lượng cuộc hẹn">
				{[0, 1, 2, 3].map((n) => (
					<button key={n} type="button" aria-pressed={length === n} onClick={() => duration(n)}>
						{n ? n * 30 + ' phút' : 'Tự chọn'}
					</button>
				))}
			</div>
			<div className={styles.month}>
				<h2 className={styles.monthName} aria-live="polite">
					{monthLabel(strip[0], strip.at(-1))}
				</h2>
				<div className={styles.turns}>
					<button
						type="button"
						aria-label="7 ngày trước"
						disabled={week === 0}
						onClick={() => resetWeek(week - 1)}
					>
						<Icon name="chevron_left" size={20} />
					</button>
					<button
						type="button"
						aria-label="7 ngày sau"
						disabled={week === lastWeek}
						onClick={() => resetWeek(week + 1)}
					>
						<Icon name="chevron_right" size={20} />
					</button>
				</div>
			</div>

			<div className={styles.days} role="group" aria-label="Chọn ngày">
				{strip.map((key) => {
					const count = byDay.get(key)?.length ?? 0;
					return (
						<button
							key={key}
							type="button"
							className={styles.day}
							disabled={count === 0}
							aria-pressed={key === day && count > 0}
							aria-label={`${dayLabel(key)}, ${count ? `còn ${count} khung giờ` : 'không còn giờ trống'}`}
							onClick={() => {
								setPicked(key);
								if (choice && dayKey(choice.start) !== key) onChoose(null);
							}}
						>
							<span>{weekdayShort(key)}</span>
							<b>{dayOfMonth(key)}</b>
							<i className={styles.dot} />
						</button>
					);
				})}
			</div>

			{!free.length || !day ? (
				<div className={styles.emptyWeek} role="status">
					{starts.length ? (
						<>
							<p>Tuần này không có giờ phù hợp.</p>
							<button type="button" onClick={() => resetWeek(null)}>
								Đến ngày còn trống đầu tiên · {dayLabel(first)}
							</button>
						</>
					) : (
						<>
							<p>Không còn khoảng trống liên tục {length * 30} phút trong 4 tuần tới.</p>
							<button type="button" onClick={() => duration(0)}>
								Xem tất cả giờ trống
							</button>
						</>
					)}
				</div>
			) : (
				<>
					<div className={styles.dayHead}>
						<h3 aria-live="polite">{dayLabel(day)}</h3>
						<p>{length ? 'Chọn giờ bắt đầu' : 'Mỗi ô 30 phút'}</p>
					</div>
					{PARTS.map(({ label, from, to }) => {
						const part = free.filter((slot) => minuteOfDay(slot) >= from && minuteOfDay(slot) < to);
						if (!part.length) return null;
						return (
							<div
								key={label}
								className={styles.part}
								role="group"
								aria-label={`Giờ buổi ${label.toLowerCase()}`}
							>
								<span aria-hidden="true">{label}</span>
								<div className={styles.times}>
									{part.map((slot) => (
										<button
											key={slot}
											type="button"
											className={styles.time}
											aria-pressed={
												choice !== null &&
												(length ? slot === choice.start : slot >= choice.start && slot < choice.end)
											}
											aria-label={`${clock(slot)} đến ${clock(slot + (length || 1) * SLOT_MS)}`}
											onClick={(event) => {
												const tile = event.currentTarget;
												if (
													window.innerWidth < 768 &&
													tile.getBoundingClientRect().bottom > window.innerHeight - 165
												) {
													tile.scrollIntoView({ block: 'center', behavior: 'instant' });
												}
												onChoose(
													length
														? choice?.start === slot
															? null
															: { start: slot, end: slot + length * SLOT_MS }
														: toggleSlot(choice, slot),
												);
											}}
										>
											{clock(slot)}
										</button>
									))}
								</div>
							</div>
						);
					})}
					<p className={styles.hint}>
						{length
							? 'Chỉ hiện giờ đủ ' + length * 30 + ' phút liên tục.'
							: 'Chọn các ô liền nhau để hẹn lâu hơn. Chạm lại để bỏ chọn.'}
					</p>
				</>
			)}
		</>
	);
}
