import 'server-only';

import type { BookingAppointment, BookingMail, Prisma } from '@prisma/client';

import { describeUnexpectedError } from '@/lib/errorLog';
import { prisma } from '@/lib/prisma';

import { mailContent } from '../domain/mailContent';
import type { BookingMailEvent, MailRecipient } from '../types';
import type { MailPayload } from './mailQueue';
import type { Clock } from './store';

const SEND_TIMEOUT_MS = 10_000;
/** Longer than one attempt can take; after it, a sender that died is taken over. */
const LEASE_MS = 60_000;
const RETRY_AFTER_MINUTES = [1, 5, 30, 120];
const BATCH = 20;

interface MailConfig {
	apiKey: string;
	from: string;
}

/** Same account and sender as the contact form. */
export function bookingMailConfig(): MailConfig | null {
	const apiKey = process.env.RESEND_API_KEY?.trim();
	const from = process.env.INQUIRY_FROM_EMAIL?.trim();
	return apiKey && from ? { apiKey, from } : null;
}

type ClaimedMail = BookingMail & {
	appointment: BookingAppointment & { schedule: { ownerEmail: string } };
};

/** Takes one due mail. SKIP LOCKED lets several servers do this at once without doubling. */
async function claimDue(now: number): Promise<ClaimedMail | null> {
	const at = new Date(now);
	const claimed = await prisma.$queryRaw<{ id: string }[]>`
		UPDATE "BookingMail"
		SET "state" = 'SENDING', "attempts" = "attempts" + 1, "leaseUntil" = ${new Date(now + LEASE_MS)}
		WHERE "id" = (
			SELECT "id" FROM "BookingMail"
			WHERE ("state" IN ('QUEUED', 'RETRY') AND "nextAttemptAt" <= ${at})
				OR ("state" = 'SENDING' AND "leaseUntil" < ${at})
			ORDER BY "nextAttemptAt"
			LIMIT 1
			FOR UPDATE SKIP LOCKED
		)
		RETURNING "id"`;
	if (!claimed[0]) return null;
	return prisma.bookingMail.findUnique({
		where: { id: claimed[0].id },
		include: { appointment: { include: { schedule: { select: { ownerEmail: true } } } } },
	});
}

/**
 * True when the mail no longer says how things stand. Each mail tells the whole story, so a newer
 * one to the same person replaces it; the owner needs none about what they have since answered.
 */
async function isOutdated(mail: ClaimedMail, now: number): Promise<boolean> {
	const { endAt } = mail.payload as unknown as MailPayload;
	if (new Date(endAt).getTime() <= now) return true;
	if (mail.recipient === 'OWNER') return mail.version < mail.appointment.version;
	const newer = await prisma.bookingMail.count({
		where: {
			appointmentId: mail.appointmentId,
			recipient: mail.recipient,
			version: { gt: mail.version },
		},
	});
	return newer > 0;
}

type SendResult = { ok: true } | { ok: false; code: string; retry: boolean };

async function send(mail: ClaimedMail, config: MailConfig): Promise<SendResult> {
	const { appointment } = mail;
	const toOwner = mail.recipient === 'OWNER';
	const content = mailContent({
		event: mail.event as BookingMailEvent,
		recipient: mail.recipient as MailRecipient,
		facts: mail.payload as unknown as MailPayload,
		guest: { name: appointment.displayName, email: appointment.email },
	});
	try {
		const response = await fetch('https://api.resend.com/emails', {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${config.apiKey}`,
				'Content-Type': 'application/json',
				// The provider drops a repeat, so losing its answer cannot send the mail twice.
				'Idempotency-Key': `booking-${mail.id}`,
			},
			body: JSON.stringify({
				from: config.from,
				to: [toOwner ? appointment.schedule.ownerEmail : appointment.email],
				...(toOwner ? { reply_to: appointment.email } : {}),
				...content,
			}),
			signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
		});
		if (response.ok) return { ok: true };
		const retry = response.status === 429 || response.status >= 500;
		return { ok: false, code: `HTTP_${response.status}`, retry };
	} catch (error) {
		const timedOut = error instanceof Error && error.name === 'TimeoutError';
		return { ok: false, code: timedOut ? 'TIMEOUT' : 'NETWORK', retry: true };
	}
}

async function settle(
	mail: ClaimedMail,
	data: Prisma.BookingMailUpdateManyMutationInput,
): Promise<void> {
	await prisma.bookingMail.updateMany({
		// Only the attempt that still holds the lease may write its result.
		where: { id: mail.id, state: 'SENDING', attempts: mail.attempts },
		data: { leaseUntil: null, errorCode: null, ...data },
	});
}

/** Sends what is due. Safe to call at any time and from several places at once. */
export async function deliverDueMail(clock: Clock = Date.now): Promise<number> {
	const config = bookingMailConfig();
	if (!config) return 0;
	let sent = 0;
	for (let i = 0; i < BATCH; i += 1) {
		const mail = await claimDue(clock());
		if (!mail) break;
		if (await isOutdated(mail, clock())) {
			await settle(mail, { state: 'SUPERSEDED' });
			continue;
		}
		const result = await send(mail, config);
		if (result.ok) {
			sent += 1;
			await settle(mail, { state: 'SENT', sentAt: new Date(clock()) });
			continue;
		}
		const wait = result.retry ? RETRY_AFTER_MINUTES[mail.attempts - 1] : undefined;
		console.error(
			`[booking-mail] ${mail.id} attempt ${mail.attempts}: ${result.code}${wait ? '' : ', given up'}`,
		);
		await settle(mail, {
			state: wait ? 'RETRY' : 'FAILED',
			errorCode: result.code,
			...(wait ? { nextAttemptAt: new Date(clock() + wait * 60_000) } : {}),
		});
	}
	return sent;
}

/** For `after()` and the timer: a mail that cannot go now stays queued. */
export async function deliverDueMailQuietly(): Promise<void> {
	try {
		await deliverDueMail();
	} catch (error) {
		console.error('[booking-mail]', describeUnexpectedError(error));
	}
}
