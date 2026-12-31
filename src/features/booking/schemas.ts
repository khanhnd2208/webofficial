import { z } from 'zod';

import { MAX_REPEAT_WEEKS, MESSAGE_MAX, NOTE_MAX, PLACE_MAX } from './domain/rules';
import { SLOT_MS, dayStart } from './domain/time';
import { BOOKING_MODES } from './types';

const BAD_TIME = 'Khung giờ không hợp lệ';

/** Trimmed text without control characters; line breaks survive only where asked. */
function text(max: number, label: string, { lines = false }: { lines?: boolean } = {}) {
	return z
		.string()
		.transform((value) =>
			value
				.replace(/\r\n?/g, '\n')
				.replace(lines ? /[\u0000-\u0009\u000B-\u001F\u007F]+/g : /[\u0000-\u001F\u007F]+/g, ' ')
				.trim(),
		)
		.pipe(z.string().max(max, `${label} dài tối đa ${max} ký tự`));
}

const optionalText = (...args: Parameters<typeof text>) =>
	text(...args)
		.nullish()
		.transform((value) => value || null);

const instant = z
	.number({ error: BAD_TIME })
	.int(BAD_TIME)
	.positive(BAD_TIME)
	.max(4_102_444_800_000, BAD_TIME)
	.refine((value) => value % SLOT_MS === 0, BAD_TIME);

const version = z.number().int().positive();
const mode = z.enum(BOOKING_MODES, { error: 'Chọn gặp online hoặc gặp trực tiếp' });

/** Name, email and rights come from the session only, so unknown fields are refused. */
export const requestSchema = z.strictObject({
	idempotencyKey: z.uuid('Yêu cầu không hợp lệ'),
	start: instant,
	end: instant,
	mode,
	suggestedPlace: optionalText(PLACE_MAX, 'Nơi gặp đề xuất'),
	note: optionalText(NOTE_MAX, 'Lời nhắn', { lines: true }),
});
export type RequestInput = z.output<typeof requestSchema>;

export const guestChangeSchema = z.discriminatedUnion('action', [
	z.strictObject({ action: z.literal('move'), version, start: instant, end: instant }),
	z.strictObject({ action: z.literal('keep'), version }),
	z.strictObject({ action: z.literal('cancel'), version }),
]);
export type GuestChangeInput = z.output<typeof guestChangeSchema>;

const message = optionalText(MESSAGE_MAX, 'Lời nhắn', { lines: true });
const place = optionalText(PLACE_MAX * 2, 'Link hoặc địa chỉ');

export const ownerDecisionSchema = z.discriminatedUnion('action', [
	z.strictObject({ action: z.literal('approve'), version, mode: mode.optional(), place }),
	z.strictObject({ action: z.literal('decline'), version, message }),
	z.strictObject({ action: z.literal('cancel'), version, message, removeTime: z.boolean() }),
	z.strictObject({ action: z.literal('place'), version, mode, place }),
]);
export type OwnerDecisionInput = z.output<typeof ownerDecisionSchema>;

export const windowCreateSchema = z.strictObject({
	start: instant,
	end: instant,
	/** 1 is this week only. */
	weeks: z.number().int().min(1).max(MAX_REPEAT_WEEKS).default(1),
});
export type WindowCreateInput = z.output<typeof windowCreateSchema>;

export const windowUpdateSchema = z.strictObject({ start: instant, end: instant });
export type WindowUpdateInput = z.output<typeof windowUpdateSchema>;

export const windowDeleteSchema = z.strictObject({
	/** Also the same hours in the weeks after. */
	following: z.boolean().default(false),
});

export const scheduleSchema = z.strictObject({ accepting: z.boolean() });

export const dateSchema = z
	.string()
	.refine((value) => dayStart(value) !== null, 'Ngày không hợp lệ');
