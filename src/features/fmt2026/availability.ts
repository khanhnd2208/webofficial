import { AppError } from '@/lib/appError';

/** The FMT 2026 booth is over. Flip this flag to run the prize draw again. */
export const FMT2026_IS_CLOSED = true;

export const FMT2026_CLOSED_MESSAGE = 'Quầy quà FMT 2026 đã khép lại.';

export function assertBoothOpen() {
	if (FMT2026_IS_CLOSED) throw new AppError(FMT2026_CLOSED_MESSAGE, 410, 'EVENT_CLOSED');
}
