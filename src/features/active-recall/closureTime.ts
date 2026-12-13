/**
 * Client-safe helpers for the Active Recall closing schedule. Times are entered and shown in
 * Vietnam time (UTC+7, no daylight saving) so server and browser render the same text.
 */
/** `ended`: the course is over for good (see `@/config/endedCourses`); learners see a goodbye. */
export type RecallClosure =
	| { closed: false }
	| { closed: true; reopensAt: string | null; ended?: boolean };

export type AdminRecallClosure = {
	closedFrom: string | null;
	closedUntil: string | null;
	closedNow: boolean;
};

const VN_OFFSET_MS = 7 * 60 * 60 * 1000;

/** ISO instant → `YYYY-MM-DDTHH:mm` for a datetime-local input, in Vietnam time. */
export function isoToVnInput(iso: string | null): string {
	if (!iso) return '';
	const time = new Date(iso).getTime();
	if (Number.isNaN(time)) return '';
	return new Date(time + VN_OFFSET_MS).toISOString().slice(0, 16);
}

/** `YYYY-MM-DDTHH:mm` typed in Vietnam time → ISO instant; null when empty or invalid. */
export function vnInputToIso(value: string): string | null {
	if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
	const time = new Date(`${value}:00+07:00`).getTime();
	return Number.isNaN(time) ? null : new Date(time).toISOString();
}

/** `11:00, 08/12/2026` in Vietnam time. */
export function formatVnTime(iso: string): string {
	const local = isoToVnInput(iso);
	if (!local) return '';
	const [date, clock] = local.split('T');
	const [year, month, day] = date.split('-');
	return `${clock}, ${day}/${month}/${year}`;
}
