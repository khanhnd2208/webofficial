'use client';

import { useSyncExternalStore, type Ref } from 'react';

import {
	dayKey,
	dayLabel,
	durationLabel,
	minutesBetween,
	rangeLabel,
	weekdayShort,
	type Instant,
} from '../domain/time';
import styles from './booking.module.css';

const VIETNAM_OFFSET = -7 * 60;
const never = () => () => {};

/** The start on the visitor's own clock, only for someone who is not on Vietnam time. */
export function LocalTime({ start }: { start: Instant }) {
	const offset = useSyncExternalStore(
		never,
		() => new Date(start).getTimezoneOffset(),
		() => VIETNAM_OFFSET,
	);
	if (offset === VIETNAM_OFFSET) return null;
	const local = new Date(new Date(start).getTime() - offset * 60_000).toISOString();
	return (
		<span className={styles.local}>
			Giờ nơi bạn: {local.slice(11, 16)} {weekdayShort(local.slice(0, 10))}
		</span>
	);
}

/** One meeting time said once: the hours large, the day and length under them. */
export default function When({
	startAt,
	endAt,
	headingRef,
}: {
	startAt: Instant;
	endAt: Instant;
	/** Makes the hours the heading of the page's step. */
	headingRef?: Ref<HTMLHeadingElement>;
}) {
	const hours = rangeLabel(startAt, endAt);
	return (
		<div className={styles.when}>
			{headingRef ? (
				<h2 ref={headingRef} tabIndex={-1} className={styles.hours}>
					{hours}
				</h2>
			) : (
				<p className={styles.hours}>{hours}</p>
			)}
			<p>
				{dayLabel(dayKey(startAt))} · {durationLabel(minutesBetween(startAt, endAt))}
			</p>
			<LocalTime start={startAt} />
		</div>
	);
}
