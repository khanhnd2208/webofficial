import { z } from 'zod';

import { youtubeVideoId } from './music';

export const RECALL_LETTER_MAX_HTML = 60_000;

export const recallLetterInputSchema = z.object({
	title: z.string().trim().min(1, 'Hãy đặt tiêu đề cho thư').max(160, 'Tiêu đề tối đa 160 ký tự'),
	bodyHtml: z.string().max(RECALL_LETTER_MAX_HTML, 'Thư quá dài'),
	signature: z.string().trim().max(200, 'Phần ký tên tối đa 200 ký tự').default(''),
	postscript: z.string().trim().max(1_000, 'Tái bút tối đa 1.000 ký tự').default(''),
	musicUrl: z
		.string()
		.trim()
		.max(500)
		.default('')
		.refine((value) => !value || youtubeVideoId(value) !== null, 'Nhạc nền cần là link YouTube'),
	/** Empty sends to the whole course. */
	classIds: z.array(z.string().min(1)).max(200).default([]),
	status: z.enum(['DRAFT', 'PUBLISHED']),
});

export const recallLetterUpdateSchema = z.union([
	recallLetterInputSchema.extend({ expectedUpdatedAt: z.string().optional() }),
	z.object({ status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']) }).strict(),
]);

export type RecallLetterInput = z.infer<typeof recallLetterInputSchema>;
