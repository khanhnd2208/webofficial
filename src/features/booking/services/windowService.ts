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

async function checkBusy(tx: Tx, span: Span, now: number, except?: string) {
	assertDrawable(span, now);
	const overlap = { startAt: { lt: new Date(span.end) }, endAt: { gt: new Date(span.start) } };
	if (
		await tx.bookingBusy.findFirst({
			where: { ...overlap, ...(except ? { id: { not: except } } : {}) },
		})
	)
		throw new AppError('Đã có giờ bận trong khoảng này. Hãy chọn giờ khác.', 409, 'SLOT_TAKEN');
	const conflict = await tx.bookingAppointment.findFirst({
		where: {
			OR: [
				{ ...overlap, status: 'CONFIRMED' },
				{ ...overlap, status: 'PENDING', startAt: { ...overlap.startAt, gt: new Date(now) } },
				{
					status: 'CONFIRMED',
					proposedStartAt: { ...overlap.startAt, gt: new Date(now) },
					proposedEndAt: overlap.endAt,
				},
			],
		},
	});
	if (conflict)
		throw new AppError(
			'Trùng lịch đã duyệt hoặc yêu cầu đang chờ. Hãy xử lý lịch hẹn trước.',
			409,
			'SLOT_TAKEN',
		);
}

export async function addBusy({ start, end, weeks }: WindowCreateInput, clock: Clock = Date.now) {
	const seriesId = crypto.randomUUID();
	await withLockedSchedule(async (tx, _schedule, now) => {
		for (let week = 0; week < weeks; week++) {
			const span = { start: start + week * WEEK_MS, end: end + week * WEEK_MS };
			await checkBusy(tx, span, now);
			await tx.bookingBusy.create({
				data: { scheduleId: SCHEDULE_ID, seriesId, ...toDates(span) },
			});
		}
	}, clock);
}

async function findBusy(tx: Tx, id: string) {
	const row = await tx.bookingBusy.findUnique({ where: { id } });
	if (!row) throw new AppError('Giờ bận đã thay đổi. Hãy tải lại lịch.', 409, 'STALE_VERSION');
	return row;
}

export async function updateBusy(id: string, span: WindowUpdateInput, clock: Clock = Date.now) {
	await withLockedSchedule(async (tx, _schedule, now) => {
		const row = await findBusy(tx, id);
		await checkBusy(tx, span, now, id);
		await tx.bookingBusy.update({
			where: { id },
			data: {
				...toDates(span),
				seriesId:
					startOfDay(span.start) === startOfDay(row.startAt.getTime())
						? row.seriesId
						: crypto.randomUUID(),
			},
		});
	}, clock);
}

export async function removeBusy(id: string, following: boolean) {
	await withLockedSchedule(async (tx) => {
		const row = await findBusy(tx, id);
		await tx.bookingBusy.deleteMany({
			where: following ? { seriesId: row.seriesId, startAt: { gte: row.startAt } } : { id },
		});
	});
}
