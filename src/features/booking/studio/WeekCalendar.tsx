'use client';

import { useEffect, useRef, useState, type PointerEvent } from 'react';

import { cellAt, dragSpan, layLanes, ROWS, type Cell, type DragKind } from '../domain/calendarGrid';
import { overlaps, type Span } from '../domain/rules';
import {
	dayKey,
	dayLabel,
	dayOfMonth,
	minuteOfDay,
	rangeLabel,
	SLOT_MS,
	weekdayShort,
} from '../domain/time';
import type { AdminBooking, AdminWindow } from '../types';
import styles from './studio.module.css';

const FIRST_HOUR_SHOWN = 7;
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

interface Drag {
	kind: DragKind;
	from: Cell;
	window: AdminWindow | null;
	span: Span;
	moved: boolean;
}

const spanOf = ({ startAt, endAt }: { startAt: string; endAt: string }): Span => ({
	start: Date.parse(startAt),
	end: Date.parse(endAt),
});

const place = ({ start, end }: Span) => ({
	top: `${(minuteOfDay(start) / 1440) * 100}%`,
	height: `${((end - start) / (ROWS * SLOT_MS)) * 100}%`,
});

/**
 * A mouse draws, moves and stretches free time directly. A finger scrolls, so there a tap opens the
 * same form that the keyboard reaches through the buttons.
 */
export default function WeekCalendar({
	days,
	now,
	windows,
	bookings,
	busy,
	onDraw,
	onMoveWindow,
	onOpenWindow,
	onOpenBooking,
}: {
	/** The days shown: a week, or one day on a phone. */
	days: string[];
	now: number;
	windows: AdminWindow[];
	bookings: AdminBooking[];
	busy: boolean;
	onDraw: (span: Span) => void;
	onMoveWindow: (window: AdminWindow, span: Span) => void;
	onOpenWindow: (window: AdminWindow) => void;
	onOpenBooking: (booking: AdminBooking) => void;
}) {
	const scrollRef = useRef<HTMLDivElement>(null);
	const gridRef = useRef<HTMLDivElement>(null);
	const [drag, setDrag] = useState<Drag | null>(null);
	/** A drag ends in a click on whatever is under it; that click is not a request to open it. */
	const dragged = useRef(false);

	useEffect(() => {
		const box = scrollRef.current;
		// A little early, so the first hour's label is not cut.
		if (box) box.scrollTop = (box.scrollHeight * FIRST_HOUR_SHOWN) / 24 - 12;
	}, []);

	function cellOf(event: { clientX: number; clientY: number }): Cell {
		return cellAt(
			event.clientX,
			event.clientY,
			gridRef.current!.getBoundingClientRect(),
			days.length,
		);
	}

	function begin(event: PointerEvent, kind: DragKind, window: AdminWindow | null) {
		dragged.current = false;
		if (event.pointerType !== 'mouse' || event.button !== 0 || busy) return;
		event.stopPropagation();
		const from = cellOf(event);
		const span = dragSpan(kind, from, from, days, window && spanOf(window));
		gridRef.current!.setPointerCapture(event.pointerId);
		setDrag({ kind, from, window, span, moved: false });
	}

	function follow(event: PointerEvent) {
		if (!drag) return;
		const to = cellOf(event);
		const moved = drag.moved || to.day !== drag.from.day || to.row !== drag.from.row;
		if (!moved) return;
		const span = dragSpan(drag.kind, drag.from, to, days, drag.window && spanOf(drag.window));
		setDrag({ ...drag, span, moved });
	}

	function finish() {
		if (!drag) return;
		setDrag(null);
		dragged.current = true;
		const { window, span, moved } = drag;
		if (!window) onDraw(moved ? span : hourFrom(span.start));
		else if (!moved) onOpenWindow(window);
		else if (span.start !== spanOf(window).start || span.end !== spanOf(window).end) {
			onMoveWindow(window, span);
		}
	}

	/** One tap asks for an hour, cut short at midnight. */
	function hourFrom(start: number): Span {
		const length = minuteOfDay(start) === 1410 ? SLOT_MS : 2 * SLOT_MS;
		return { start, end: start + length };
	}

	function tap(event: { clientX: number; clientY: number }) {
		if (dragged.current) {
			dragged.current = false;
			return;
		}
		const cell = cellOf(event);
		onDraw(hourFrom(dragSpan('create', cell, cell, days, null).start));
	}

	/** A booking at the start of free time lies over its label. */
	function labelHidden(window: AdminWindow): boolean {
		const { start } = spanOf(window);
		return bookings.some((booking) => overlaps({ start, end: start + SLOT_MS }, spanOf(booking)));
	}

	const today = dayKey(now);
	return (
		<div className={styles.calendar} style={{ '--days': days.length } as React.CSSProperties}>
			<div className={styles.dayNames} aria-hidden="true">
				<span />
				{days.map((day) => (
					<span key={day} data-today={day === today || undefined}>
						{weekdayShort(day)} <b>{dayOfMonth(day)}</b>
					</span>
				))}
			</div>
			<div ref={scrollRef} className={styles.scroll}>
				<div className={styles.hours} aria-hidden="true">
					{HOURS.map((hour) => (
						<span key={hour}>{hour ? `${String(hour).padStart(2, '0')}:00` : ''}</span>
					))}
				</div>
				<div
					ref={gridRef}
					className={styles.grid}
					data-testid="booking-calendar"
					data-dragging={drag?.moved || undefined}
					onPointerDown={(event) => begin(event, 'create', null)}
					onPointerMove={follow}
					onPointerUp={finish}
					onPointerCancel={() => setDrag(null)}
					onClick={tap}
				>
					{days.map((day) => {
						const onDay = (item: { startAt: string }) => dayKey(item.startAt) === day;
						return (
							<section key={day} className={styles.column} aria-label={dayLabel(day)}>
								{day < today ? <div className={styles.gone} style={{ height: '100%' }} /> : null}
								{day === today ? (
									<div
										className={styles.gone}
										style={{ height: `${(minuteOfDay(now) / 1440) * 100}%` }}
									/>
								) : null}
								{windows.filter(onDay).map((window) => (
									<button
										key={window.id}
										type="button"
										className={styles.window}
										data-blocked={window.blocked}
										style={place(spanOf(window))}
										data-ghost={(drag?.moved && drag.window?.id === window.id) || undefined}
										aria-label={`${window.blocked ? 'Giờ bận' : 'Giờ trống'} ${rangeLabel(window.startAt, window.endAt)}, ${dayLabel(day)}. Mở để sửa`}
										onPointerDown={(event) => begin(event, 'move', window)}
										onClick={(event) => {
											event.stopPropagation();
											if (dragged.current) dragged.current = false;
											else onOpenWindow(window);
										}}
									>
										<i data-edge="start" onPointerDown={(event) => begin(event, 'start', window)} />
										{window.blocked ? (
											<span>Bận · {rangeLabel(window.startAt, window.endAt)}</span>
										) : labelHidden(window) ? null : (
											<span>{rangeLabel(window.startAt, window.endAt)}</span>
										)}
										<i data-edge="end" onPointerDown={(event) => begin(event, 'end', window)} />
									</button>
								))}
								{layLanes(
									bookings.filter(onDay).map((booking) => ({ booking, ...spanOf(booking) })),
								).map(({ booking, lane, lanes, ...span }) => (
									<button
										key={booking.id}
										type="button"
										className={styles.event}
										data-state={booking.state}
										style={
											{ ...place(span), '--lane': lane, '--lanes': lanes } as React.CSSProperties
										}
										aria-label={`${booking.state === 'PENDING' ? 'Chờ duyệt' : 'Lịch hẹn'}: ${booking.displayName ?? booking.email}, ${rangeLabel(booking.startAt, booking.endAt)}, ${dayLabel(day)}`}
										onPointerDown={(event) => {
											event.stopPropagation();
											dragged.current = false;
										}}
										onClick={(event) => {
											event.stopPropagation();
											onOpenBooking(booking);
										}}
									>
										<b>{booking.displayName ?? booking.email}</b>
										<span>{rangeLabel(booking.startAt, booking.endAt)}</span>
									</button>
								))}
								{drag && dayKey(drag.span.start) === day && (drag.moved || !drag.window) ? (
									<div className={styles.ghost} style={place(drag.span)}>
										{rangeLabel(drag.span.start, drag.span.end)}
									</div>
								) : null}
							</section>
						);
					})}
				</div>
			</div>
		</div>
	);
}
