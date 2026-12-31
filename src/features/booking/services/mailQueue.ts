import 'server-only';

import type { BookingAppointment, Prisma } from '@prisma/client';

import type { BookingMailEvent, BookingMode, MailRecipient, TimeRange } from '../types';
import { toRange, type Tx } from './store';

/** What the mail says, frozen when it was queued so a retry sends the same words. */
export interface MailPayload extends TimeRange {
	mode: BookingMode;
	place: string | null;
	/** The time before this change. */
	previous?: TimeRange;
	/** A new time the guest asks for. */
	proposed?: TimeRange;
	/** A few words from the owner. */
	message?: string;
}

/** Writes the mail next to the change it reports: both are saved, or neither is. */
export async function queueMail(
	tx: Tx,
	row: BookingAppointment,
	event: BookingMailEvent,
	recipients: readonly MailRecipient[],
	extra: { previous?: { startAt: Date; endAt: Date }; message?: string | null } = {},
): Promise<void> {
	const payload: MailPayload = {
		...toRange(row),
		mode: row.mode as BookingMode,
		place: row.place,
		...(extra.previous ? { previous: toRange(extra.previous) } : {}),
		...(row.proposedStartAt && row.proposedEndAt
			? { proposed: toRange({ startAt: row.proposedStartAt, endAt: row.proposedEndAt }) }
			: {}),
		...(extra.message ? { message: extra.message } : {}),
	};
	await tx.bookingMail.createMany({
		data: recipients.map((recipient) => ({
			appointmentId: row.id,
			version: row.version,
			event,
			recipient,
			payload: payload as unknown as Prisma.InputJsonObject,
		})),
	});
}
