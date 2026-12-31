'use client';

import { useEffect, useState } from 'react';

export interface BookingStatus {
	/** Someone can ask for a time now. */
	open: boolean;
	/** Booking has been turned on, maybe paused since: people may still have appointments. */
	started: boolean;
}

const HIDDEN: BookingStatus = { open: false, started: false };

let asked: Promise<BookingStatus> | null = null;

async function ask(): Promise<BookingStatus> {
	const response = await fetch('/api/booking/status');
	const body = (await response.json()) as { ok?: boolean; data?: BookingStatus };
	if (!response.ok || !body.data) throw new Error('No booking status');
	return body.data;
}

/**
 * Whether the ways in to booking should show. Asked once per page load, and "no" until answered,
 * so nothing on the site leads to a page that cannot take a booking.
 */
export function useBookingStatus(needed = true): BookingStatus {
	const [status, setStatus] = useState(HIDDEN);

	useEffect(() => {
		if (!needed) return;
		let gone = false;
		asked ??= ask();
		asked.then(
			(answer) => {
				if (!gone) setStatus(answer);
			},
			() => {
				// Ask again next time; the link is a convenience, not worth an error.
				asked = null;
			},
		);
		return () => {
			gone = true;
		};
	}, [needed]);

	return status;
}
