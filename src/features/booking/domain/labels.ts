import type { BookingMode, TimeRange } from '../types';
import { dayKey, dayLabel, durationLabel, minutesBetween, rangeLabel } from './time';

export const MODE_LABELS: Record<BookingMode, string> = {
	ONLINE: 'Gặp online',
	IN_PERSON: 'Gặp trực tiếp',
};

/** `09:00 – 10:30, Thứ Ba, 12 tháng 1 năm 2027 (1 giờ 30 phút, giờ Việt Nam)` */
export function whenLabel({ startAt, endAt }: TimeRange): string {
	const length = durationLabel(minutesBetween(startAt, endAt));
	return `${rangeLabel(startAt, endAt)}, ${dayLabel(dayKey(startAt), { year: true })} (${length}, giờ Việt Nam)`;
}
