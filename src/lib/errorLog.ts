const EMAIL_PATTERN = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const LONG_NUMBER_PATTERN = /\d{6,}/g;

export interface UnexpectedErrorSummary {
	name: string;
	message: string;
	code?: string;
	/** Where it was thrown: stack frames only, because the text above them repeats the message. */
	at: string[];
}

/**
 * What the server log keeps about an error nobody expected. Only the last line of the message is
 * used: Prisma prints the whole query, student data included, above its actual reason. Emails and
 * long numbers (phones, student codes) are masked.
 */
export function describeUnexpectedError(error: unknown): UnexpectedErrorSummary {
	const source = error instanceof Error ? error : new Error(String(error));
	const lastLine =
		source.message
			.split('\n')
			.map((line) => line.trim())
			.filter(Boolean)
			.at(-1) ?? '';
	const code = (error as { code?: unknown } | null | undefined)?.code;
	return {
		name: source.name,
		message: lastLine
			.replace(EMAIL_PATTERN, '[email]')
			.replace(LONG_NUMBER_PATTERN, '[number]')
			.slice(0, 300),
		...(typeof code === 'string' || typeof code === 'number' ? { code: String(code) } : {}),
		at:
			error instanceof Error
				? (error.stack ?? '')
						.split('\n')
						.filter((line) => /^\s+at /.test(line))
						.slice(0, 5)
						.map((line) => line.trim())
				: [],
	};
}
