'use client';

import { useMemo, useState } from 'react';

import { spanFrom } from '../domain/choice';
import type { Span } from '../domain/rules';
import {
	addDays,
	clock,
	dayKey,
	dayLabel,
	dayOfMonth,
	minuteOfDay,
	weekdayShort,
	weekStart,
} from '../domain/time';
import type { Availability } from '../types';
import styles from './booking.module.css';

const PARTS = [
	{ label: 'Sáng', from: 0, to: 12 * 60 },
	{ label: 'Chiều', from: 12 * 60, to: 18 * 60 },
	{ label: 'Tối', from: 18 * 60, to: 24 * 60 },
];
/** Room the bar with the chosen time takes at the bottom of a phone. */
const BAR_HEIGHT = 175;

/** Every week that has room, at once, then the start times of the day chosen. */
export default function TimePicker({
	availability: { fromDate, slots },
	length,
	choice,
	onChoose,
}: {
	availability: Availability;
	/** Half-hours wanted; a start with less room after it gives what there is. */
	length: number;
	choice: Span | null;
	onChoose: (choice: Span | null) => void;
}) {
	const byDay = useMemo(() => {
		const days = new Map<string, number[]>();
		for (const slot of slots) {
			const key = dayKey(slot);
			const day = days.get(key);
			if (day) day.push(slot);
			else days.set(key, [slot]);
		}
		return days;
	}, [slots]);
	const weeks = useMemo(() => [...new Set([...byDay.keys()].map(weekStart))], [byDay]);

	const [picked, setPicked] = useState<string | null>(choice ? dayKey(choice.start) : null);
	const first = byDay.keys().next().value ?? fromDate;
	const day = picked && byDay.has(picked) ? picked : first;
	const free = byDay.get(day) ?? [];
	const cells = weeks.flatMap((monday) =>
		Array.from({ length: 7 }, (_, index) => addDays(monday, index)),
	);

	return (
		<>
			<div className={styles.days} role="group" aria-label="Chọn ngày">
				{cells.slice(0, 7).map((key) => (
					<span key={key} className={styles.weekday} aria-hidden="true">
						{weekdayShort(key)}
					</span>
				))}
				{cells.map((key, index) => {
					const count = byDay.get(key)?.length ?? 0;
					const newMonth = index === 0 || cells[index - 1].slice(0, 7) !== key.slice(0, 7);
					return (
						<button
							key={key}
							type="button"
							className={styles.day}
							disabled={count === 0}
							aria-pressed={key === day}
							aria-label={`${dayLabel(key)}, ${count ? `còn ${count} khung giờ` : 'không còn giờ trống'}`}
							onClick={() => {
								setPicked(key);
								if (choice && dayKey(choice.start) !== key) onChoose(null);
							}}
						>
							{dayOfMonth(key)}
							{newMonth ? <small>/{Number(key.slice(5, 7))}</small> : null}
						</button>
					);
				})}
			</div>

			<h3 className={styles.dayName} aria-live="polite">
				{dayLabel(day)}
			</h3>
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
									aria-pressed={choice?.start === slot}
									data-within={(choice && slot > choice.start && slot < choice.end) || undefined}
									onClick={(event) => {
										const tile = event.currentTarget;
										if (
											window.innerWidth < 768 &&
											tile.getBoundingClientRect().bottom > window.innerHeight - BAR_HEIGHT
										) {
											tile.scrollIntoView({ block: 'center', behavior: 'instant' });
										}
										onChoose(
											choice?.start === slot ? null : spanFrom(slot, length, new Set(slots)),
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
		</>
	);
}
