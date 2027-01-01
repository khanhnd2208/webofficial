/**
 * Vietnam wall-clock time. The country has one zone and no daylight saving, so a fixed UTC+7 is
 * exact and gives the same labels on the server, in Hà Nội and in a browser set to any other zone.
 */

export const TIME_ZONE = 'Asia/Ho_Chi_Minh';
export const SLOT_MINUTES = 30;
export const SLOT_MS = SLOT_MINUTES * 60_000;
export const DAY_MS = 24 * 60 * 60_000;
export const HOUR_MS = 60 * 60_000;
const OFFSET_MS = 7 * HOUR_MS;

const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const WEEKDAYS_SHORT = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export type Instant = Date | string | number;

function ms(value: Instant): number {
	return typeof value === 'number' ? value : new Date(value).getTime();
}

/** The instant shifted so that its UTC fields read as Vietnam's. */
function local(value: Instant): Date {
	return new Date(ms(value) + OFFSET_MS);
}

/** `2027-01-11`, the Vietnam date of an instant. */
export function dayKey(value: Instant): string {
	return local(value).toISOString().slice(0, 10);
}

/** `14:30`, the Vietnam time of an instant. */
export function clock(value: Instant): string {
	return local(value).toISOString().slice(11, 16);
}

/** Midnight in Vietnam at the start of the day, or null for a date that does not exist. */
export function dayStart(key: string): number | null {
	if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
	const utc = Date.parse(`${key}T00:00:00.000Z`);
	if (Number.isNaN(utc) || new Date(utc).toISOString().slice(0, 10) !== key) return null;
	return utc - OFFSET_MS;
}

export function addDays(key: string, days: number): string {
	const start = dayStart(key);
	if (start === null) throw new RangeError(`Not a date: ${key}`);
	return dayKey(start + days * DAY_MS);
}

/** Midnight at the start of the Vietnam day an instant falls on. */
export function startOfDay(value: Instant): number {
	return dayStart(dayKey(value))!;
}

/** Monday of the week a date falls in. */
export function weekStart(key: string): string {
	const weekday = new Date(`${key}T00:00:00.000Z`).getUTCDay();
	return addDays(key, -((weekday + 6) % 7));
}

/** Minutes since midnight in Vietnam. */
export function minuteOfDay(value: Instant): number {
	return Math.round((ms(value) - startOfDay(value)) / 60_000);
}

/** The instant of `HH:mm` on a date; `24:00` is the end of the day. Null when it is not a time. */
export function atTime(key: string, time: string): number | null {
	const start = dayStart(key);
	const match = /^(\d{2}):(\d{2})$/.exec(time);
	if (start === null || !match) return null;
	const minutes = Number(match[1]) * 60 + Number(match[2]);
	if (Number(match[2]) > 59 || minutes > 24 * 60) return null;
	return start + minutes * 60_000;
}

/** `14:30` for minutes since midnight; the end of the day reads `24:00`. */
export function minutesLabel(minutes: number): string {
	return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export function weekdayShort(key: string): string {
	return WEEKDAYS_SHORT[new Date(`${key}T00:00:00.000Z`).getUTCDay()];
}

export function dayOfMonth(key: string): number {
	return Number(key.slice(8));
}

/** `Thứ Hai, 11 tháng 1`, with the year when asked. */
export function dayLabel(key: string, { year = false }: { year?: boolean } = {}): string {
	const weekday = WEEKDAYS[new Date(`${key}T00:00:00.000Z`).getUTCDay()];
	return `${weekday}, ${dayOfMonth(key)} tháng ${Number(key.slice(5, 7))}${year ? ` năm ${key.slice(0, 4)}` : ''}`;
}

/** `Tháng 1 năm 2027`, or both ends when a strip of days crosses a month. */
export function monthLabel(from: string, to: string = from): string {
	const [y1, m1] = [from.slice(0, 4), Number(from.slice(5, 7))];
	const [y2, m2] = [to.slice(0, 4), Number(to.slice(5, 7))];
	if (y1 !== y2) return `Tháng ${m1}/${y1} – ${m2}/${y2}`;
	return m1 === m2 ? `Tháng ${m1} năm ${y1}` : `Tháng ${m1} – ${m2} năm ${y1}`;
}

/** `14:00 – 15:30`; an end at midnight reads `24:00`. */
export function rangeLabel(startAt: Instant, endAt: Instant): string {
	const end = clock(endAt);
	return `${clock(startAt)} – ${end === '00:00' ? '24:00' : end}`;
}

/** `30 phút`, `1 giờ`, `1 giờ 30 phút`. */
export function durationLabel(minutes: number): string {
	const hours = Math.floor(minutes / 60);
	const rest = minutes % 60;
	return [hours ? `${hours} giờ` : '', rest ? `${rest} phút` : ''].filter(Boolean).join(' ');
}

/** `Hôm nay`, `Ngày mai`, `Còn 5 ngày`: how far off a time is, in Vietnam days. */
export function daysAwayLabel(now: Instant, at: Instant): string {
	const days = Math.round((startOfDay(at) - startOfDay(now)) / DAY_MS);
	if (days <= 0) return 'Hôm nay';
	return days === 1 ? 'Ngày mai' : `Còn ${days} ngày`;
}

export function minutesBetween(startAt: Instant, endAt: Instant): number {
	return Math.round((ms(endAt) - ms(startAt)) / 60_000);
}
