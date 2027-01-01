'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';

import SignInWithGoogleButton from '@/app/dang-nhap/sign-in-with-google-button';
import { ContactLink } from '@/components/contact';
import { routes } from '@/config/routes';
import { inAppBrowserName } from '@/lib/auth/inAppBrowser';
import { startGoogleSignIn } from '@/lib/auth/startGoogleSignIn';

import { choiceHref, isFree } from '../domain/choice';
import type { Span } from '../domain/rules';
import { dayKey, dayLabel, durationLabel, minutesBetween, rangeLabel } from '../domain/time';
import type { Availability, GuestBooking, GuestBookings } from '../types';
import styles from './booking.module.css';
import { bookingApi, BookingError, type NewRequest } from './bookingClient';
import BookingInbox from './BookingInbox';
import BookingFrame, { type Picture } from './BookingFrame';
import CurrentBooking from './CurrentBooking';
import PastBookings from './PastBookings';
import ReviewForm, { type Draft } from './ReviewForm';
import TimePicker from './TimePicker';

const GONE = 'Giờ bạn chọn không còn trống. Bạn chọn giờ khác nhé.';
const EMPTY_DRAFT: Draft = { mode: 'ONLINE', suggestedPlace: '', note: '' };
const NO_BOOKINGS: GuestBookings = { current: null, past: [] };

type Step = 'pick' | 'review' | 'move';

function stillFree(choice: Span | null, availability: Availability | null): boolean {
	return choice !== null && availability !== null && isFree(choice, new Set(availability.slots));
}

/**
 * Both booking pages. What shows follows from the server's answer first (a live booking is always
 * shown before anything else) and from the guest's own step second.
 */
export default function BookingDesk({
	page,
	account,
	serverNow,
	initialAvailability,
	initialBookings,
	initialChoice,
}: {
	page: 'book' | 'mine';
	account: string | null;
	serverNow: string;
	/** Null when it could not be read. */
	initialAvailability: Availability | null;
	initialBookings: GuestBookings | null;
	/** The time in the address, brought back from signing in. */
	initialChoice: Span | null;
}) {
	const router = useRouter();
	const [email, setEmail] = useState(account);
	const [availability, setAvailability] = useState(initialAvailability);
	const [bookings, setBookings] = useState(initialBookings ?? NO_BOOKINGS);
	/** Saying "no appointments" when they could not be read would be wrong. */
	const [unread, setUnread] = useState(account !== null && initialBookings === null);
	const [choice, setChoice] = useState(
		stillFree(initialChoice, initialAvailability) ? initialChoice : null,
	);
	const [step, setStep] = useState<Step>(account && choice ? 'review' : 'pick');
	const [problem, setProblem] = useState<string | null>(initialChoice && !choice ? GONE : null);
	const [done, setDone] = useState<string | null>(null);
	const [draft, setDraft] = useState(EMPTY_DRAFT);
	const [duration, setDuration] = useState(0);
	const [busy, setBusy] = useState(false);
	const [justSent, setJustSent] = useState(false);
	const inApp = useSyncExternalStore(
		() => () => {},
		() => inAppBrowserName(navigator.userAgent) !== null,
		() => false,
	);

	const headingRef = useRef<HTMLHeadingElement>(null);
	/** Answers that arrive after a newer question was asked are dropped. */
	const latest = useRef(0);
	/** One key per thing asked for, kept until it changes, so sending again cannot ask twice. */
	const sending = useRef<{ content: string; key: string } | null>(null);
	const pushed = useRef(false);

	const { current, past } = bookings;
	const now = Date.parse(availability?.now ?? serverNow);
	const view = current
		? step === 'move'
			? 'move'
			: 'current'
		: page === 'mine'
			? unread
				? 'error'
				: 'none'
			: !availability
				? 'error'
				: !availability.accepting
					? 'paused'
					: !availability.slots.length
						? 'full'
						: step === 'review' && choice && email
							? 'review'
							: 'pick';

	/** A step forward gets its own history entry, so the phone's Back returns to the calendar. */
	function enter(next: 'review' | 'move') {
		window.history.pushState(null, '', window.location.href);
		pushed.current = true;
		setStep(next);
	}

	function leave() {
		if (pushed.current) window.history.back();
		pushed.current = false;
		setStep('pick');
	}

	function showAvailability(next: Availability) {
		setAvailability(next);
		if (choice && !stillFree(choice, next)) {
			setChoice(null);
			setProblem(GONE);
			if (step === 'review') leave();
		}
	}

	function loseSession(message: string) {
		sending.current = null;
		if (page === 'mine') {
			router.push(`${routes.login}?from=${encodeURIComponent(routes.myBooking)}`);
			return;
		}
		setEmail(null);
		setBookings(NO_BOOKINGS);
		setDraft(EMPTY_DRAFT);
		setStep('pick');
		setProblem(message);
	}

	async function refresh() {
		const id = ++latest.current;
		try {
			const [mine, free] = await Promise.all([
				email ? bookingApi.mine() : NO_BOOKINGS,
				bookingApi.availability(step === 'move'),
			]);
			if (id !== latest.current) return;
			setBookings(mine);
			setUnread(false);
			// A lost reply may be reconciled only when the tab comes back online.
			if (mine.current && sending.current) {
				setAvailability(free);
				setProblem(null);
				return finishRequest();
			}
			showAvailability(free);
		} catch (error) {
			if (id !== latest.current) return;
			if (error instanceof BookingError && error.code === 'SIGNED_OUT') loseSession(error.message);
			// Otherwise keep what is on the page; the server checks every action anyway.
		}
	}

	const onReturn = useEffectEvent(() => {
		if (document.visibilityState === 'visible' && !busy) void refresh();
	});
	const onBack = useEffectEvent(() => {
		pushed.current = false;
		if (!busy) setStep('pick');
	});
	useEffect(() => {
		if (window.location.search) {
			window.history.replaceState(null, '', window.location.pathname);
		}
		const shown = (event: PageTransitionEvent) => {
			if (event.persisted) onReturn();
		};
		const back = () => onBack();
		const visible = () => onReturn();
		document.addEventListener('visibilitychange', visible);
		window.addEventListener('pageshow', shown);
		window.addEventListener('popstate', back);
		return () => {
			document.removeEventListener('visibilitychange', visible);
			window.removeEventListener('pageshow', shown);
			window.removeEventListener('popstate', back);
		};
	}, []);
	useEffect(() => {
		if (view !== 'current' && view !== 'full' && view !== 'paused') return;
		const sync = window.setInterval(() => onReturn(), 45000);
		return () => window.clearInterval(sync);
	}, [view]);

	const shownView = useRef(view);
	useEffect(() => {
		if (shownView.current === view) return;
		shownView.current = view;
		headingRef.current?.focus();
	}, [view]);

	/** Runs one change, then shows what the server says, also when the answer was lost or refused. */
	async function act(run: () => Promise<GuestBooking>, onDone: (booking: GuestBooking) => void) {
		latest.current += 1;
		setBusy(true);
		setProblem(null);
		setDone(null);
		try {
			const booking = await run();
			setBookings(({ past: earlier }) =>
				booking.state === 'PENDING' || booking.state === 'CONFIRMED'
					? { current: booking, past: earlier }
					: { current: null, past: [booking, ...earlier] },
			);
			onDone(booking);
		} catch (error) {
			await recover(error);
		} finally {
			setBusy(false);
		}
	}

	async function recover(error: unknown) {
		if (!(error instanceof BookingError)) throw error;
		if (error.code === 'SIGNED_OUT') return loseSession(error.message);
		setProblem(error.message);
		if (['RATE_LIMITED', 'SAME_TIME', 'FAILED'].includes(error.code)) return;
		try {
			const [mine, free] = await Promise.all([
				bookingApi.mine(),
				bookingApi.availability(step === 'move'),
			]);
			setBookings(mine);
			setAvailability(free);
			// The request went through and only its answer was lost.
			if (step === 'review' && mine.current && error.code === 'OFFLINE') {
				setProblem(null);
				return finishRequest();
			}
			if (choice && !stillFree(choice, free)) {
				setChoice(null);
				if (step === 'review') leave();
			}
			if (mine.current && step !== 'move') {
				sending.current = null;
				setDraft(EMPTY_DRAFT);
				leave();
			}
		} catch {
			// Still offline: the message is up, the form is as it was, and the key is kept.
		}
	}

	function finishRequest() {
		sending.current = null;
		setJustSent(true);
		setDraft(EMPTY_DRAFT);
		setChoice(null);
		leave();
	}

	function send() {
		if (!choice) return;
		const content: Omit<NewRequest, 'idempotencyKey'> = { ...choice, ...draft };
		const written = JSON.stringify(content);
		if (sending.current?.content !== written) {
			sending.current = { content: written, key: crypto.randomUUID() };
		}
		const { key } = sending.current;
		void act(() => bookingApi.request({ ...content, idempotencyKey: key }), finishRequest);
	}

	async function startMove() {
		latest.current += 1;
		setBusy(true);
		setProblem(null);
		try {
			setAvailability(await bookingApi.availability(true));
			setChoice(null);
			enter('move');
		} catch (error) {
			await recover(error);
		} finally {
			setBusy(false);
		}
	}

	function move() {
		if (!choice || !current) return;
		void act(
			() => bookingApi.change(current.id, { action: 'move', version: current.version, ...choice }),
			(booking) => {
				setChoice(null);
				setJustSent(false);
				setDone(booking.proposed ? 'Đã gửi đề nghị đổi giờ.' : 'Đã đổi giờ.');
				leave();
			},
		);
	}

	function change(action: 'keep' | 'cancel') {
		if (!current) return;
		void act(
			() => bookingApi.change(current.id, { action, version: current.version }),
			() => {
				setJustSent(false);
				setDone(action === 'cancel' ? 'Đã hủy lịch hẹn.' : 'Lịch hẹn giữ giờ cũ.');
				if (action === 'cancel') void refresh();
			},
		);
	}

	const leads: Record<typeof view, [lead: string, picture: Picture]> = {
		pick: ['Chọn giờ và gửi yêu cầu. Tôi sẽ xác nhận trong mục Lịch hẹn của tôi.', 'cups'],
		move: ['Bạn chọn giờ mới phù hợp hơn nhé.', 'cups'],
		review: ['Bạn có thể viết trước đôi dòng để tôi chuẩn bị cho buổi gặp.', 'notebook'],
		current: [
			current?.state === 'CONFIRMED'
				? 'Cảm ơn bạn đã dành thời gian. Hẹn gặp bạn trong buổi trò chuyện tới.'
				: 'Cảm ơn bạn. Tôi sẽ xem yêu cầu và trả lời sớm.',
			'letter',
		],
		none: ['Nơi bạn xem, đổi hoặc hủy lịch hẹn với tôi.', 'quiet'],
		error: ['Bạn chọn một giờ thuận tiện nhé.', 'quiet'],
		paused: ['Tôi mở lịch theo từng đợt.', 'quiet'],
		full: ['Tôi mở lịch theo từng đợt.', 'quiet'],
	};
	const [lead, picture] = leads[view];

	const alert = problem ? (
		<p role="alert" className={`book-notice ${styles.alert}`}>
			{problem}
		</p>
	) : null;
	const chosen = choice ? (
		<p className={styles.chosen} aria-live="polite">
			<b>{rangeLabel(choice.start, choice.end)}</b>
			<span>
				{dayLabel(dayKey(choice.start))} · {durationLabel(minutesBetween(choice.start, choice.end))}
			</span>
		</p>
	) : null;
	const nothing = (title: string, words: string, action: React.ReactNode) => (
		<div className={styles.nothing}>
			{alert}
			<h2 ref={headingRef} tabIndex={-1} className={styles.heading}>
				{title}
			</h2>
			<p className={styles.words}>{words}</p>
			{action}
		</div>
	);
	const write = <ContactLink className="book-link">Gửi lời nhắn cho tôi</ContactLink>;

	return (
		<BookingFrame
			title={page === 'mine' ? 'Lịch hẹn' : 'Đặt lịch'}
			marked={page === 'mine' ? 'của bạn' : 'với tôi'}
			lead={lead}
			picture={picture}
			showMineLink={page === 'book' && email !== null && !current}
		>
			{email ? <BookingInbox key={email} revision={current?.version ?? view} /> : null}
			<p role="status" className={done ? styles.done : 'sr-only'}>
				{done}
			</p>
			{view === 'pick' || view === 'move' ? (
				<>
					{view === 'move' ? (
						<div className={styles.moveHead}>
							<button type="button" className={styles.back} onClick={leave} disabled={busy}>
								<span>Giữ giờ hiện tại</span>
							</button>
							<h2 ref={headingRef} tabIndex={-1} className={styles.heading}>
								Chọn giờ mới
							</h2>
						</div>
					) : null}
					{alert}
					{availability?.slots.length ? (
						<TimePicker
							length={duration}
							setLength={setDuration}
							availability={availability}
							choice={choice}
							onChoose={(next) => {
								setChoice(next);
								setProblem(null);
								setDone(null);
							}}
						/>
					) : (
						<p className={styles.words}>Hiện không còn giờ trống nào khác.</p>
					)}
					<div className={`${styles.confirm} book-leaf`} data-chosen={choice ? '' : undefined}>
						{chosen}
						{!choice ? (
							<button
								type="button"
								className={`book-button ${styles.wide} ${styles.idle}`}
								disabled
							>
								Chọn giờ để tiếp tục
							</button>
						) : view === 'move' ? (
							<button
								type="button"
								className={`book-button ${styles.wide}`}
								onClick={move}
								disabled={busy}
							>
								{busy
									? 'Đang gửi…'
									: current?.state === 'CONFIRMED'
										? 'Xin đổi sang giờ này'
										: 'Đổi sang giờ này'}
							</button>
						) : email ? (
							<button
								type="button"
								className={`book-button ${styles.wide}`}
								onClick={() => enter('review')}
							>
								Tiếp tục
							</button>
						) : inApp ? (
							<Link
								href={`${routes.login}?from=${encodeURIComponent(choiceHref(choice))}`}
								className={`book-button ${styles.wide}`}
							>
								Đăng nhập bằng Google
							</Link>
						) : (
							<SignInWithGoogleButton redirectTo={choiceHref(choice)} />
						)}
						{!email ? (
							<p className={styles.caption}>Bạn cần đăng nhập Google để gửi yêu cầu.</p>
						) : null}
					</div>
				</>
			) : null}
			{view === 'review' && choice && email ? (
				<ReviewForm
					email={email}
					choice={choice}
					draft={draft}
					busy={busy}
					problem={problem}
					headingRef={headingRef}
					onDraft={setDraft}
					onBack={leave}
					onSwitchAccount={() =>
						void startGoogleSignIn(choiceHref(choice), { chooseAccount: true }).catch(() =>
							setProblem('Không mở được Google. Bạn thử lại nhé.'),
						)
					}
					onSend={send}
				/>
			) : null}
			{view === 'current' && current && email ? (
				<CurrentBooking
					key={`${current.id}-${current.version}`}
					booking={current}
					email={email}
					now={now}
					justSent={justSent}
					busy={busy}
					problem={problem}
					headingRef={headingRef}
					onMove={availability?.accepting ? () => void startMove() : undefined}
					onKeep={() => change('keep')}
					onCancel={() => change('cancel')}
				/>
			) : null}
			{view === 'none'
				? nothing(
						'Bạn chưa có lịch hẹn nào sắp tới',
						'Khi bạn gửi yêu cầu, nó sẽ hiện ở đây.',
						<Link href={routes.booking} className="book-button">
							Đặt lịch
						</Link>,
					)
				: null}
			{view === 'error'
				? nothing(
						'Chưa tải được lịch',
						'Bạn thử lại sau ít phút nhé.',
						<button type="button" className="book-button" onClick={() => window.location.reload()}>
							Thử lại
						</button>,
					)
				: null}
			{view === 'paused'
				? nothing(
						'Hiện tôi chưa nhận lịch mới',
						'Nếu cần trao đổi, bạn cứ viết cho tôi vài dòng.',
						write,
					)
				: null}
			{view === 'full'
				? nothing(
						'Bốn tuần tới chưa có giờ trống',
						'Bạn quay lại sau, hoặc viết cho tôi vài dòng để hẹn giờ khác nhé.',
						write,
					)
				: null}
			{page === 'mine' && view !== 'move' ? <PastBookings past={past} /> : null}
		</BookingFrame>
	);
}
