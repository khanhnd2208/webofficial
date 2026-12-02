import { z } from 'zod';

import { CASE_STUDY_MAX_SOURCE_LENGTH } from './parser';

export const caseHintSchema = z.object({ label: z.string(), correct: z.boolean() });
export const caseQuestionSchema = z.object({
	label: z.string(),
	prompt: z.string(),
	answer: z.string(),
	mistake: z.string().default(''),
});
export const storedCaseHintsSchema = z.array(caseHintSchema).catch([]);
export const storedCaseQuestionsSchema = z.array(caseQuestionSchema).catch([]);

export const caseStudySettingsSchema = z.object({ enabled: z.boolean() });

export const caseStudyImportSchema = z.object({
	text: z.string().min(1, 'Hãy dán nội dung case').max(CASE_STUDY_MAX_SOURCE_LENGTH),
});

export const caseStudyUpdateSchema = z.union([
	z.object({ status: z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']) }).strict(),
	z.object({ source: z.string().min(1).max(200_000) }).strict(),
]);
