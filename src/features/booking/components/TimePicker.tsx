'use client';

import { useMemo, useState } from 'react';

import { Icon } from '@/components/ui/Icon';

import { toggleSlot } from '../domain/choice';
import type { Span } from '../domain/rules';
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
	choice,
	onChoose,
}: {
	availability: Availability;
	choice: Span | null;
	onChoose: (choice: Span | null) => void;
}) {
	const { fromDate, untilDate, slots } = availability;
	const byDay = useMemo(() => {
		const days = new Map<string, number[]>();
		for (const slot of slots) {
			const key = dayKey(slot);
			days.set(key, [...(days.get(key) ?? []), slot]);
		}
		return days;
	}, [slots]);
	const days = useMemo(() => {
		const all: string[] = [];
		for (let day = fromDate; day < untilDate; day = addDays(day, 1)) all.push(day);
		return all;
	}, [fromDate, untilDate]);

	const [picked, setPicked] = useState<string | null>(choice ? dayKey(choice.start) : null);
	// A day can run out while the page is open; fall back to the first that still has room.
	const day = picked && byDay.has(picked) ? picked : (byDay.keys().next().value ?? fromDate);
	const [turned, setTurned] = useState<number | null>(null);
	const lastWeek = Math.ceil(days.length / WEEK) - 1;
	const week = Math.min(turned ?? Math.floor(Math.max(0, days.indexOf(day)) / WEEK), lastWeek);
	const strip = days.slice(week * WEEK, week * WEEK + WEEK);
	const free = byDay.get(day) ?? [];

	return (
		<>
			<div className={styles.month}>
				<h2 className={styles.monthName} aria-live="polite">
					{monthLabel(strip[0], strip.at(-1))}
				</h2>
				<div className={styles.turns}>
					<button
						type="button"
						aria-label="7 ngày trước"
						disabled={week === 0}
						onClick={() => setTurned(week - 1)}
					>
						<Icon name="chevron_left" size={20} />
					</button>
					<button
						type="button"
						aria-label="7 ngày sau"
						disabled={week === lastWeek}
						onClick={() => setTurned(week + 1)}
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

			<div className={styles.dayHead}>
				<h3>{dayLabel(day)}</h3>
				<p>Mỗi ô 30 phút</p>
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
									aria-pressed={choice !== null && slot >= choice.start && slot < choice.end}
									aria-label={`${clock(slot)} đến ${clock(slot + SLOT_MS)}`}
									onClick={() => onChoose(toggleSlot(choice, slot))}
								>
									{clock(slot)}
								</button>
							))}
						</div>
					</div>
				);
			})}
			<p className={styles.hint}>Cần lâu hơn, bạn chọn thêm các ô liền nhau.</p>
		</>
	);
}
