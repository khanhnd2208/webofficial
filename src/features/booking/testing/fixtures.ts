import type { AdminBooking, AdminOverview, Availability, GuestBooking } from '../types';
import { atTime } from './clock';

export const DAY = '2027-01-13';
export const NOW = new Date(atTime('2027-01-11', '08:00')).toISOString();

const iso = (time: string, day = DAY) => new Date(atTime(day, time)).toISOString();

export function availabilityOf(times: string[], more: Partial<Availability> = {}): Availability {
	return {
		now: NOW,
		open: true,
		accepting: true,
		fromDate: '2027-01-11',
		untilDate: '2027-02-08',
		slots: times.map((time) => atTime(DAY, time)),
		...more,
	};
}

export function bookingOf(
	from: string,
	to: string,
	more: Partial<GuestBooking> = {},
): GuestBooking {
	return {
		id: `b-${from}`,
		version: 1,
		startAt: iso(from),
		endAt: iso(to),
		state: 'PENDING',
		mode: 'ONLINE',
		suggestedPlace: null,
		note: null,
		place: null,
		proposed: null,
		closedBy: null,
		closeMessage: null,
		...more,
	};
}

export function adminBookingOf(
	name: string,
	from: string,
	to: string,
	more: Partial<AdminBooking> = {},
): AdminBooking {
	return {
		...bookingOf(from, to),
		id: name,
		displayName: name,
		email: 'khach@example.com',
		createdAt: NOW,
		failedMails: [],
		...more,
	};
}

export function overviewOf(more: Partial<AdminOverview> = {}): AdminOverview {
	return {
		now: NOW,
		schedule: { accepting: true, ownerEmail: 'chu@example.com' },
		isOwner: true,
		mailReady: true,
		weekStart: '2027-01-11',
		windows: [{ id: 'w1', startAt: iso('09:00'), endAt: iso('12:00') }],
		week: [],
		waiting: [],
		upcoming: [],
		past: [],
		...more,
	};
}
