import 'server-only';

import { AppError } from '@/lib/appError';

import { cutWindow, isDaySpan, joinWindow, OWNER_HORIZON_DAYS, type Span } from '../domain/rules';
import { DAY_MS, startOfDay } from '../domain/time';
import type { WindowCreateInput, WindowUpdateInput } from '../schemas';
import { SCHEDULE_ID, toDates, toSpan, withLockedSchedule, type Clock, type Tx } from './store';

const WEEK_MS = 7 * DAY_MS;

function assertDrawable(span: Span, now: number): void {
	if (!isDaySpan(span)) {
		throw new AppError('Khung giờ phải nằm gọn trong một ngày.', 400, 'INVALID_RANGE');
	}
	if (span.end <= now) throw new AppError('Khung giờ này đã qua.', 409, 'TOO_SOON');
	if (span.end > startOfDay(now) + OWNER_HORIZON_DAYS * DAY_MS) {
		throw new AppError(`Chỉ mở được trong ${OWNER_HORIZON_DAYS} ngày tới.`, 409, 'TOO_FAR');
	}
}

/** Adds free time, joining it to the free time it touches that day. */
async function addSpan(tx: Tx, span: Span): Promise<void> {
	const near = await tx.bookingWindow.findMany({
		where: {
			startAt: { lte: new Date(startOfDay(span.start) + DAY_MS) },
			endAt: { gte: new Date(startOfDay(span.start)) },
		},
	});
	const { joined, result } = joinWindow(
		near.map((row) => ({ id: row.id, ...toSpan(row) })),
		span,
	);
	await tx.bookingWindow.deleteMany({ where: { id: { in: joined.map(({ id }) => id) } } });
	await tx.bookingWindow.create({ data: { scheduleId: SCHEDULE_ID, ...toDates(result) } });
}

async function findWindow(tx: Tx, id: string): Promise<Span> {
	const row = await tx.bookingWindow.findUnique({ where: { id } });
	if (!row) {
		throw new AppError('Khung giờ này vừa thay đổi. Lịch đã được tải lại.', 409, 'STALE_VERSION');
	}
	return toSpan(row);
}

export async function addWindow(
	{ start, end, weeks }: WindowCreateInput,
	clock: Clock = Date.now,
): Promise<void> {
	await withLockedSchedule(async (tx, _schedule, now) => {
		for (let week = 0; week < weeks; week += 1) {
			const span = { start: start + week * WEEK_MS, end: end + week * WEEK_MS };
			assertDrawable(span, now);
			await addSpan(tx, span);
		}
	}, clock);
}

/** Moves or resizes free time. Appointments already agreed are not touched. */
export async function updateWindow(
	id: string,
	span: WindowUpdateInput,
	clock: Clock = Date.now,
): Promise<void> {
	await withLockedSchedule(async (tx, _schedule, now) => {
		await findWindow(tx, id);
		assertDrawable(span, now);
		await tx.bookingWindow.delete({ where: { id } });
		await addSpan(tx, span);
	}, clock);
}

/** @param following also removes free time at the same hours in every later week. */
export async function removeWindow(id: string, following: boolean): Promise<void> {
	await withLockedSchedule(async (tx) => {
		const span = await findWindow(tx, id);
		const later = following
			? await tx.bookingWindow.findMany({ where: { startAt: { gt: new Date(span.start) } } })
			: [];
		const same = later.filter((row) => {
			const other = toSpan(row);
			const apart = other.start - span.start;
			return apart % WEEK_MS === 0 && other.end - span.end === apart;
		});
		await tx.bookingWindow.deleteMany({
			where: { id: { in: [id, ...same.map((row) => row.id)] } },
		});
	});
}

/** Takes a stretch out of the free time, for a meeting that is off because the owner is busy. */
export async function cutFreeTime(tx: Tx, cut: Span): Promise<void> {
	const rows = await tx.bookingWindow.findMany({
		where: { startAt: { lt: new Date(cut.end) }, endAt: { gt: new Date(cut.start) } },
	});
	for (const row of rows) {
		await tx.bookingWindow.delete({ where: { id: row.id } });
		await tx.bookingWindow.createMany({
			data: cutWindow(toSpan(row), cut).map((part) => ({
				scheduleId: SCHEDULE_ID,
				...toDates(part),
			})),
		});
	}
}
