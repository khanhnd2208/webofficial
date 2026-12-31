/** Shapes the server sends and the pages read. Times are ISO strings; dates are Vietnam dates. */

export const BOOKING_MODES = ['ONLINE', 'IN_PERSON'] as const;
export type BookingMode = (typeof BOOKING_MODES)[number];

export const BOOKING_STATUSES = ['PENDING', 'CONFIRMED', 'DECLINED', 'CANCELLED'] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

/** Stored status read against the clock: an unanswered request whose time has come is EXPIRED. */
export type BookingState = BookingStatus | 'EXPIRED' | 'DONE';

export type ClosedBy = 'GUEST' | 'OWNER' | 'SYSTEM';

/** Each reports one change, and says all there is to know about the appointment after it. */
export const BOOKING_MAIL_EVENTS = [
	/** A new request: a receipt to the guest, a prompt to the owner. */
	'REQUESTED',
	/** The guest moved a request that was still waiting. To the owner. */
	'REQUEST_MOVED',
	/** The guest asks to move an agreed appointment. To the owner. */
	'CHANGE_REQUESTED',
	'APPROVED',
	'DECLINED',
	/** Another request got the time. */
	'TAKEN',
	/** The owner agreed to the new time. */
	'MOVED',
	/** The owner kept the old time. */
	'CHANGE_DECLINED',
	'CANCELLED_BY_GUEST',
	'CANCELLED_BY_OWNER',
	/** The meeting link or address was set or changed. */
	'PLACE',
] as const;
export type BookingMailEvent = (typeof BOOKING_MAIL_EVENTS)[number];
export type MailRecipient = 'GUEST' | 'OWNER';
export type MailState = 'QUEUED' | 'SENDING' | 'SENT' | 'RETRY' | 'FAILED' | 'SUPERSEDED';

export interface TimeRange {
	startAt: string;
	endAt: string;
}

/** What anyone may see: when there is room, and nothing about who took the rest. */
export interface Availability {
	/** Server time, so a wrong device clock changes nothing. */
	now: string;
	/** False until the owner has turned booking on. */
	open: boolean;
	/** False while the owner takes no new requests. */
	accepting: boolean;
	fromDate: string;
	/** First date that is out of reach. */
	untilDate: string;
	/** Start of every free half-hour, in epoch milliseconds, ascending. */
	slots: number[];
}

/** An appointment as its own guest sees it. */
export interface GuestBooking extends TimeRange {
	id: string;
	version: number;
	state: BookingState;
	mode: BookingMode;
	suggestedPlace: string | null;
	note: string | null;
	/** Meeting link or address, once agreed. */
	place: string | null;
	proposed: TimeRange | null;
	closedBy: ClosedBy | null;
	closeMessage: string | null;
}

export interface GuestBookings {
	/** The one request or appointment still ahead, if any. */
	current: GuestBooking | null;
	past: GuestBooking[];
}

export interface AdminWindow extends TimeRange {
	id: string;
}

export interface AdminMail {
	id: string;
	recipient: MailRecipient;
	event: BookingMailEvent;
	state: MailState;
}

export interface AdminBooking extends GuestBooking {
	displayName: string | null;
	email: string;
	createdAt: string;
	/** Mail that did not get through and needs the owner's hand. */
	failedMails: AdminMail[];
}

export interface AdminOverview {
	now: string;
	/** Null until booking is turned on. */
	schedule: { accepting: boolean; ownerEmail: string } | null;
	/** False when another admin account owns the schedule. */
	isOwner: boolean;
	mailReady: boolean;
	weekStart: string;
	windows: AdminWindow[];
	/** Requests and appointments that fall in the week shown. */
	week: AdminBooking[];
	/** Requests and change proposals waiting for an answer, oldest time first. */
	waiting: AdminBooking[];
	upcoming: AdminBooking[];
	past: AdminBooking[];
}
