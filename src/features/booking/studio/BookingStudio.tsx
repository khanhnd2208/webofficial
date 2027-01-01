'use client';

import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';

import { AdminDrawer } from '@/components/admin/AdminDrawer';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminBadge, AdminButton, AdminLink } from '@/components/admin/AdminPrimitives';
import { useAdminConfirm } from '@/components/admin/useAdminConfirm';
import { Icon } from '@/components/ui/Icon';
import { Toast } from '@/components/ui/Dialog';
import { routes } from '@/config/routes';
import { AdminApiError } from '@/lib/admin/client';

import { bookableSpan, type Span } from '../domain/rules';
import {
	addDays,
	atTime,
	dayKey,
	dayOfMonth,
	HOUR_MS,
	SLOT_MS,
	startOfDay,
	DAY_MS,
	monthLabel,
	weekdayShort,
	weekStart,
} from '../domain/time';
import type { OwnerDecisionInput } from '../schemas';
import type { AdminBooking, AdminOverview, AdminWindow } from '../types';
import BookingDetail from './BookingDetail';
import BookingList from './BookingList';
import styles from './studio.module.css';
import { studioApi } from './studioApi';
import WeekCalendar from './WeekCalendar';
import BookingInbox from '../components/BookingInbox';
import WeekTools from './WeekTools';
import WindowForm from './WindowForm';

const REFRESH_MS = 60_000;
const NARROW = '(max-width: 760px)';

type Open =
	| { kind: 'window'; blocked?: boolean; window: AdminWindow | null; span: Span }
	| { kind: 'booking'; id: string }
	| null;
const MARK_NAMES = {
	free: 'có giờ trống',
	blocked: 'có giờ bận',
	PENDING: 'có yêu cầu chờ',
	CONFIRMED: 'có lịch hẹn',
};

type Tab = 'waiting' | 'upcoming' | 'past';

const DONE: Record<OwnerDecisionInput['action'], string> = {
	approve: 'Đã duyệt. Khách sẽ nhận thông báo trên web.',
	decline: 'Đã trả lời khách.',
	cancel: 'Đã hủy và báo khách.',
	place: 'Đã lưu và báo khách.',
};

function useNarrow(): boolean {
	return useSyncExternalStore(
		(change) => {
			const query = window.matchMedia(NARROW);
			query.addEventListener('change', change);
			return () => query.removeEventListener('change', change);
		},
		() => window.matchMedia(NARROW).matches,
		() => false,
	);
}

export default function BookingStudio({
	initial,
	email,
}: {
	initial: AdminOverview;
	/** The account looking at this page. */
	email: string;
}) {
	const [data, setData] = useState(initial);
	const [day, setDay] = useState(dayKey(initial.now));
	const [open, setOpen] = useState<Open>(null);
	const [tab, setTab] = useState<Tab>(initial.waiting.length ? 'waiting' : 'upcoming');
	const [busy, setBusy] = useState(false);
	const [problem, setProblem] = useState<string | null>(null);
	const [toast, setToast] = useState('');
	const { confirm, dialog } = useAdminConfirm();
	const narrow = useNarrow();
	const latest = useRef(0);

	const now = Date.parse(data.now);
	const week = weekStart(day);
	const days = Array.from({ length: 7 }, (_, index) => addDays(week, index));
	const everything = [...data.waiting, ...data.upcoming, ...data.week, ...data.past];
	const shown = open?.kind === 'booking' ? everything.find(({ id }) => id === open.id) : undefined;

	async function load(target = week) {
		const id = ++latest.current;
		const next = await studioApi.overview(target);
		if (id === latest.current) setData(next);
	}

	async function show(nextDay: string) {
		if (weekStart(nextDay) === week) {
			setDay(nextDay);
			return;
		}
		setDay(nextDay);
		try {
			await load(weekStart(nextDay));
		} catch (error) {
			setDay((current) => (current === nextDay ? data.weekStart : current));
			setToast(messageOf(error));
		}
	}

	const refresh = useEffectEvent(() => {
		// A quiet refresh: if it fails, the next one or the next action will say so.
		if (document.visibilityState === 'visible' && !busy) load().catch(() => undefined);
	});
	useEffect(() => {
		const tick = () => refresh();
		const timer = window.setInterval(tick, REFRESH_MS);
		document.addEventListener('visibilitychange', tick);
		return () => {
			window.clearInterval(timer);
			document.removeEventListener('visibilitychange', tick);
		};
	}, []);

	/** Runs one change and reloads, also after a refusal: the page may have been out of date. */
	async function act(run: () => Promise<unknown>, done: string): Promise<boolean> {
		setBusy(true);
		setProblem(null);
		let refused: string | null = null;
		try {
			await run();
			setToast(done);
		} catch (error) {
			refused = messageOf(error);
			setProblem(refused);
		}
		await load().catch(() => undefined);
		setBusy(false);
		return refused === null;
	}

	function close() {
		setOpen(null);
		setProblem(null);
	}

	function draw(span: Span) {
		if (span.end <= now) {
			setToast('Khung giờ này đã qua.');
			return;
		}
		setProblem(null);
		setOpen({ kind: 'window', window: null, span });
	}

	function editWindow(window: AdminWindow) {
		setProblem(null);
		setOpen({
			kind: 'window',
			window,
			span: { start: Date.parse(window.startAt), end: Date.parse(window.endAt) },
		});
	}

	function addTime(blocked: boolean) {
		const today = dayKey(now);
		const target = day < today ? today : day;
		const earliest = blocked ? now : bookableSpan(now).start;
		const next = Math.ceil(earliest / SLOT_MS) * SLOT_MS;
		let start = Math.max(atTime(target, '09:00')!, next);
		if (dayKey(start) > target) start = atTime(dayKey(start), '09:00')!;
		const end = Math.min(start + HOUR_MS, startOfDay(start) + DAY_MS);
		setProblem(null);
		setOpen({ kind: 'window', blocked, window: null, span: { start, end } });
	}

	async function moveWindow(window: AdminWindow, span: Span) {
		const before = data;
		const moved = {
			...window,
			startAt: new Date(span.start).toISOString(),
			endAt: new Date(span.end).toISOString(),
		};
		setData({
			...data,
			windows: data.windows.map((item) => (item.id === window.id ? moved : item)),
		});
		const ok = await act(
			() =>
				(window.blocked ? studioApi.updateBusy : studioApi.updateWindow)(
					window.id,
					span.start,
					span.end,
				),
			window.blocked ? 'Đã đổi giờ bận.' : 'Đã đổi giờ trống.',
		);
		if (ok) return;
		setData((current) => (current.windows.includes(moved) ? before : current));
		// Nothing is open to show the reason in.
		setProblem((reason) => {
			setToast(reason ?? '');
			return null;
		});
	}

	async function saveWindow(span: Span, weeks: number) {
		if (open?.kind !== 'window') return;
		const { window } = open;
		const ok = await act(
			() =>
				window
					? (window.blocked ? studioApi.updateBusy : studioApi.updateWindow)(
							window.id,
							span.start,
							span.end,
						)
					: (open.blocked ? studioApi.addBusy : studioApi.addWindow)(span.start, span.end, weeks),
			window
				? window.blocked
					? 'Đã đổi giờ bận.'
					: 'Đã đổi giờ trống.'
				: open.blocked
					? 'Đã thêm giờ bận.'
					: 'Đã mở giờ trống.',
		);
		if (ok) {
			close();
			await show(dayKey(span.start));
		}
	}
	async function removeWindow(following: boolean) {
		if (open?.kind !== 'window' || !open.window) return;
		const { id } = open.window;
		if (
			following &&
			!(await confirm({
				title: 'Bỏ khung này và các tuần sau?',
				description: open.window.blocked
					? 'Các giờ trống bên dưới có thể được đặt lại. Những lần trước không đổi.'
					: 'Các tuần sau có cùng ngày trong tuần và khung giờ cũng sẽ bị bỏ. Lịch đã duyệt vẫn giữ nguyên.',
				confirmLabel: 'Bỏ các khung giờ',
				tone: 'default',
			}))
		)
			return;
		if (
			await act(
				() => (open.window?.blocked ? studioApi.removeBusy : studioApi.removeWindow)(id, following),
				open.window.blocked ? 'Đã bỏ giờ bận.' : 'Đã bỏ giờ trống.',
			)
		)
			close();
	}

	async function decide(booking: AdminBooking, decision: OwnerDecisionInput, others: number) {
		if (decision.action === 'approve' && others > 0) {
			const agreed = await confirm({
				title: 'Duyệt lịch hẹn này?',
				description: `${others} yêu cầu khác trùng giờ sẽ nhận thông báo chọn giờ khác.`,
				confirmLabel: 'Duyệt',
				tone: 'default',
			});
			if (!agreed) return;
		}
		if (await act(() => studioApi.decide(booking.id, decision), DONE[decision.action])) close();
	}

	async function toggleAccepting(accepting: boolean) {
		if (
			!accepting &&
			!(await confirm({
				title: 'Tạm ngừng nhận lịch?',
				description: 'Khách không gửi hoặc đổi giờ được nữa. Các lịch hẹn đã có vẫn giữ nguyên.',
				confirmLabel: 'Tạm ngừng',
				tone: 'default',
			}))
		) {
			return;
		}
		await act(
			() => studioApi.setAccepting(accepting),
			accepting ? 'Đã nhận lịch trở lại.' : 'Đã tạm ngừng nhận lịch.',
		);
	}

	if (!data.schedule) {
		return (
			<>
				<AdminPageHeader title="Lịch hẹn" />
				<section className={styles.start}>
					{data.isOwner ? (
						<>
							<h2>Cho phép mọi người đặt lịch với bạn</h2>
							<p>
								Khi bật, bạn vẽ giờ trống lên lịch tuần. Khách chọn giờ và gửi yêu cầu; giờ chỉ được
								giữ khi bạn duyệt. Chưa có giờ trống thì chưa ai đặt được.
							</p>
							<p>
								Thông báo sẽ hiển thị trên web cho <b>{email}</b>. Chỉ tài khoản này xem và duyệt
								được.
							</p>
							{problem ? (
								<p className={styles.problem} role="alert">
									{problem}
								</p>
							) : null}
							<AdminButton
								pending={busy}
								onClick={() => void act(studioApi.open, 'Đã bật đặt lịch.')}
							>
								Bật đặt lịch
							</AdminButton>
						</>
					) : (
						<>
							<h2>Lịch này thuộc về một tài khoản quản trị khác</h2>
							<p>Chỉ tài khoản đã bật đặt lịch mới xem và duyệt được yêu cầu.</p>
						</>
					)}
				</section>
				<Toast message={toast} visible={toast !== ''} onDismiss={() => setToast('')} />
			</>
		);
	}

	const { accepting } = data.schedule;
	const changingWeek = data.weekStart !== week;
	/** On a phone only one day shows, so the day buttons say what the others hold. */
	const marks = (key: string) => {
		const on = ({ startAt }: { startAt: string }) => dayKey(startAt) === key;
		const kinds: (keyof typeof MARK_NAMES)[] = [
			...(data.windows.some((w) => !w.blocked && on(w)) ? (['free'] as const) : []),
			...(data.windows.some((w) => w.blocked && on(w)) ? (['blocked'] as const) : []),
			...(['PENDING', 'CONFIRMED'] as const).filter((state) =>
				data.week.some((item) => item.state === state && on(item)),
			),
		];
		return (
			<i>
				{kinds.map((kind) => (
					<span key={kind} data-kind={kind}>
						<span className="sr-only">, {MARK_NAMES[kind]}</span>
					</span>
				))}
			</i>
		);
	};
	const tabs: [Tab, string, AdminBooking[], string][] = [
		['waiting', 'Chờ duyệt', data.waiting, 'Không có yêu cầu nào đang chờ.'],
		['upcoming', 'Sắp tới', data.upcoming, 'Chưa có lịch hẹn nào sắp tới.'],
		['past', 'Đã qua', data.past, 'Chưa có lịch hẹn nào đã qua.'],
	];
	const [, , listed, empty] = tabs.find(([key]) => key === tab)!;

	return (
		<>
			<AdminPageHeader
				title="Lịch hẹn"
				badge={
					<AdminBadge tone={accepting ? 'success' : 'warning'} dot>
						{accepting ? 'Đang nhận lịch' : 'Đang tạm ngừng'}
					</AdminBadge>
				}
				description="Kéo hoặc chạm trên lịch để thêm giờ trống hoặc giờ bận. Chỉ lịch đã duyệt mới giữ chỗ."
				actions={
					<>
						<AdminLink href={routes.booking} external icon="external" size="sm">
							Trang của khách
						</AdminLink>
						<AdminButton
							tone="secondary"
							size="sm"
							pending={busy}
							onClick={() => void toggleAccepting(!accepting)}
						>
							{accepting ? 'Tạm ngừng nhận' : 'Nhận lịch lại'}
						</AdminButton>
						<AdminButton size="sm" tone="secondary" onClick={() => addTime(true)}>
							Thêm giờ bận
						</AdminButton>
						<AdminButton size="sm" icon="plus" onClick={() => addTime(false)}>
							Thêm giờ trống
						</AdminButton>
					</>
				}
			/>
			<BookingInbox revision={data.now} />
			<div className={styles.layout}>
				<section className={styles.side} aria-label="Danh sách lịch hẹn">
					<div className={styles.tabs} role="group" aria-label="Lọc lịch hẹn">
						{tabs.map(([key, label, items]) => (
							<button
								key={key}
								type="button"
								aria-pressed={tab === key}
								onClick={() => setTab(key)}
							>
								{label}
								{key !== 'past' && items.length ? <b>{items.length}</b> : null}
							</button>
						))}
					</div>
					<BookingList
						bookings={listed}
						empty={empty}
						onOpen={({ id }) => {
							setProblem(null);
							setOpen({ kind: 'booking', id });
						}}
					/>
				</section>

				<section className={styles.main} aria-label="Lịch tuần">
					<div className={styles.weekBar}>
						<h2 aria-live="polite">{monthLabel(days[0], days[6])}</h2>
						<AdminButton size="sm" tone="secondary" onClick={() => void show(dayKey(now))}>
							Hôm nay
						</AdminButton>
						<button
							type="button"
							aria-label="Tuần trước"
							onClick={() => void show(addDays(day, -7))}
						>
							<Icon name="chevron_left" size={18} />
						</button>
						<button type="button" aria-label="Tuần sau" onClick={() => void show(addDays(day, 7))}>
							<Icon name="chevron_right" size={18} />
						</button>
					</div>
					{changingWeek ? (
						<p role="status" className={styles.preview}>
							Đang tải lịch tuần…
						</p>
					) : (
						<>
							<WeekTools key={data.weekStart} data={data} onEdit={editWindow} />
							{narrow ? (
								<div className={styles.dayPicker} role="group" aria-label="Chọn ngày">
									{days.map((key) => (
										<button
											key={key}
											type="button"
											aria-pressed={key === day}
											onClick={() => setDay(key)}
										>
											{weekdayShort(key)} <b>{dayOfMonth(key)}</b>
											{marks(key)}
										</button>
									))}
								</div>
							) : null}
							<WeekCalendar
								key={narrow ? 'day' : 'week'}
								days={narrow ? [day] : days}
								now={now}
								windows={data.windows}
								bookings={data.week}
								busy={busy}
								onDraw={draw}
								onMoveWindow={(window, span) => void moveWindow(window, span)}
								onOpenWindow={editWindow}
								onOpenBooking={({ id }) => {
									setProblem(null);
									setOpen({ kind: 'booking', id });
								}}
							/>
							<ul className={styles.legend}>
								<li data-kind="blocked">Giờ bận</li>
								<li data-kind="free">Giờ trống</li>
								<li data-kind="PENDING">Chờ duyệt</li>
								<li data-kind="CONFIRMED">Đã duyệt</li>
							</ul>
						</>
					)}
				</section>
			</div>

			<AdminDrawer
				open={open?.kind === 'window' || shown !== undefined}
				title={
					open?.kind === 'window'
						? open.window
							? open.window.blocked
								? 'Sửa giờ bận'
								: 'Sửa giờ trống'
							: open.blocked
								? 'Thêm giờ bận'
								: 'Thêm giờ trống'
						: (shown?.displayName ?? shown?.email ?? '')
				}
				subtitle={open?.kind === 'window' ? 'Giờ Việt Nam' : shown?.email}
				onClose={close}
			>
				{open?.kind === 'window' ? (
					<WindowForm
						key={open.window?.id ?? 'new'}
						span={open.span}
						now={now}
						onKindChange={(blocked) => setOpen({ ...open, blocked })}
						blocked={open.blocked || open.window?.blocked}
						existing={open.window !== null}
						busy={busy}
						problem={problem}
						onSave={(span, weeks) => void saveWindow(span, weeks)}
						onRemove={(following) => void removeWindow(following)}
					/>
				) : shown ? (
					<BookingDetail
						key={`${shown.id}-${shown.version}`}
						booking={shown}
						waiting={data.waiting}
						now={now}
						busy={busy}
						problem={problem}
						onDecide={(decision, others) => void decide(shown, decision, others)}
					/>
				) : null}
			</AdminDrawer>
			{dialog}
			<Toast message={toast} visible={toast !== ''} onDismiss={() => setToast('')} />
		</>
	);
}

function messageOf(error: unknown): string {
	if (error instanceof AdminApiError) return error.message;
	return 'Mất kết nối. Bạn kiểm tra mạng rồi thử lại.';
}
