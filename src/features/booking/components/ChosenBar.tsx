'use client';

import type { ReactNode } from 'react';

import { Icon } from '@/components/ui/Icon';

import { slotsOf } from '../domain/choice';
import { longestRun, type Span } from '../domain/rules';
import { dayKey, dayLabel, durationLabel, rangeLabel, SLOT_MINUTES } from '../domain/time';
import styles from './booking.module.css';
import { LocalTime } from './When';

/** The time chosen, its length one tap longer or shorter, and the one way on. */
export default function ChosenBar({
	choice,
	slots,
	onLength,
	children,
}: {
	choice: Span;
	slots: readonly number[];
	/** The new length in half-hours. */
	onLength: (length: number) => void;
	children: ReactNode;
}) {
	const length = slotsOf(choice).length;
	const room = longestRun(choice.start, new Set(slots));
	return (
		<div className={`${styles.confirm} book-leaf`}>
			<div className={styles.chosen}>
				<p aria-live="polite">
					<b>{rangeLabel(choice.start, choice.end)}</b>
					<span>{dayLabel(dayKey(choice.start))}</span>
					<LocalTime start={choice.start} />
				</p>
				<div className={styles.length} role="group" aria-label="Thời lượng">
					<button
						type="button"
						aria-label="Bớt 30 phút"
						disabled={length <= 1}
						onClick={() => onLength(length - 1)}
					>
						<Icon name="remove" size={18} />
					</button>
					<span>{durationLabel(length * SLOT_MINUTES)}</span>
					<button
						type="button"
						aria-label="Thêm 30 phút"
						disabled={length >= room}
						onClick={() => onLength(length + 1)}
					>
						<Icon name="add" size={18} />
					</button>
				</div>
			</div>
			{children}
		</div>
	);
}
