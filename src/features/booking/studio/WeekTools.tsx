import { freeSlots, type Span } from '../domain/rules';
import { dayKey, dayLabel, durationLabel, rangeLabel, SLOT_MS } from '../domain/time';
import type { AdminOverview, AdminWindow, TimeRange } from '../types';
import styles from './studio.module.css';

function span(row: TimeRange) {
	return { start: Date.parse(row.startAt), end: Date.parse(row.endAt) };
}

function ranges(slots: number[]) {
	const result: Span[] = [];
	for (const start of slots) {
		const last = result.at(-1);
		if (last && last.end === start && dayKey(last.start) === dayKey(start)) last.end += SLOT_MS;
		else result.push({ start, end: start + SLOT_MS });
	}
	return result;
}

export default function WeekTools({
	data,
	onEdit,
}: {
	data: AdminOverview;
	onEdit: (item: AdminWindow) => void;
}) {
	const windows = [...data.windows].sort((a, b) => a.startAt.localeCompare(b.startAt));
	const available = windows.filter((w) => !w.blocked).map(span);
	const blocked = windows.filter((w) => w.blocked).map(span);
	const held = data.week.filter((item) => item.state === 'CONFIRMED').map(span);
	const slots = data.schedule?.accepting
		? freeSlots(available, [...blocked, ...held], Date.parse(data.now))
		: [];
	const groups = ranges(slots);
	return (
		<div className={styles.weekTools}>
			<details>
				<summary>
					Khách có thể đặt · {slots.length ? durationLabel(slots.length * 30) : 'Chưa có giờ'}
				</summary>
				<p>
					{!data.schedule?.accepting
						? 'Bạn đang tạm ngừng nhận lịch.'
						: !available.length
							? 'Chọn “Thêm giờ trống” để mở lịch tuần này. Bạn có thể chặn giờ bận trước.'
							: 'Trong tuần này, khách chỉ thấy giờ cách hiện tại ít nhất 4 tiếng, trong 28 ngày tới. Đã trừ giờ bận và lịch đã duyệt.'}
				</p>
				{groups.map(({ start, end }) => (
					<div className={styles.range} key={start}>
						<span>{dayLabel(dayKey(start))}</span>
						<b>{rangeLabel(start, end)}</b>
					</div>
				))}
			</details>
			{windows.length ? (
				<details>
					<summary>Quản lý {windows.length} khung giờ</summary>
					<p>Chọn để sửa hoặc bỏ khung giờ, kể cả khi bị lịch khác che.</p>
					{windows.map((w) => (
						<button className={styles.range} type="button" onClick={() => onEdit(w)} key={w.id}>
							<span>
								{dayLabel(dayKey(w.startAt))} · {w.blocked ? 'Bận' : 'Mở'}
							</span>
							<b>{rangeLabel(w.startAt, w.endAt)}</b>
						</button>
					))}
				</details>
			) : null}
		</div>
	);
}
