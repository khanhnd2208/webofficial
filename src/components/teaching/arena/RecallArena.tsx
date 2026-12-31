'use client';

import { AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/navigation';
import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	useTransition,
	type CSSProperties,
} from 'react';

import { useAdminConfirm } from '@/components/admin/useAdminConfirm';
import { useMotionTier } from '@/components/motion';
import { routes } from '@/config/routes';
import {
	admitToBag,
	drawCard,
	drawFromBag,
	returnToBag,
	type ArenaAwardLevel,
} from '@/features/teaching/domain/recallArena';
import type { RecallArenaData } from '@/features/teaching/types';

import { ArenaActionBar } from './ArenaActionBar';
import { ArenaCaught } from './ArenaCaught';
import { lookToward, useArenaFx } from './ArenaEffects';
import { ArenaMonster, type MonsterMood } from './ArenaFigures';
import type { CaptureFrame } from './arenaCapture';
import { ArenaFloor, type ArenaAttackCue } from './ArenaFloor';
import { ArenaHelp } from './ArenaHelp';
import { ArenaHall } from './ArenaHall';
import { ArenaHistory } from './ArenaHistory';
import { ArenaReopenedCp } from './ArenaReopenedCp';
import { ArenaSetup } from './ArenaSetup';
import { ArenaSummary } from './ArenaSummary';
import { ArenaTopBar } from './ArenaTopBar';
import { ArenaVictory } from './ArenaVictory';
import { arenaBossFor } from './arenaBosses';
import {
	ARENA_MAX_HP,
	answeredArenaIds,
	arenaCardFate,
	arenaClassLabel,
	arenaResults,
	arenaRoster,
	callablePlayers,
	displayNames,
	emptyProgress,
	fullName,
	hostSessions,
	initialConfig,
	isManualPlayer,
	loadConfig,
	newAssistTurnId,
	loadProgress,
	manualArenaPlayers,
	passStreak,
	phienLabel,
	saveConfig,
	saveProgress,
	type ArenaCardFate,
	type ArenaConfig,
	type ArenaHistoryEntry,
	type ArenaProgress,
	type ArenaResult,
} from './arenaGame';
import { playArenaSound } from './arenaSound';
import { useArenaHeroes } from './useArenaHeroes';
import { useArenaHunt } from './useArenaHunt';
import { useArenaKeyboard } from './useArenaKeyboard';
import { useArenaQuestions } from './useArenaQuestions';
import { useArenaTurnLog } from './useArenaTurnLog';
import {
	arenaErrorMessage as errorMessage,
	saveArenaGrade,
	saveMayHaveLanded,
} from './arenaTurnLog';
import { useArenaCp } from './useArenaCp';
import { useArenaSessions } from './useArenaSessions';
import { useArenaBossSize } from './useArenaBossSize';
import { STRIKE_MS, type StrikePower } from './arenaStrikes';
import styles from './arena.module.css';

type Phase = 'idle' | 'hunting' | 'caught' | 'attacking' | 'victory';

const LOW_HP = 3;
const LOOK_AHEAD = { x: 0, y: 0 };

export function RecallArena({
	data,
	initialClassId = null,
}: {
	data: RecallArenaData;
	/** Class the lecturer came from: it starts ticked. */
	initialClassId?: string | null;
}) {
	const { reduced: reducedMotion } = useMotionTier();
	const fx = useArenaFx(!reducedMotion);
	const courseId = data.course.id;
	const [config, setConfig] = useState<ArenaConfig>(() =>
		initialConfig(data, initialClassId, null),
	);
	/** False until this browser's saved choices are read, so they are not overwritten first. */
	const [restored, setRestored] = useState(false);
	const [progress, setProgress] = useState<ArenaProgress>(emptyProgress);
	const [progressLoaded, setProgressLoaded] = useState(false);
	const [setupOpen, setSetupOpen] = useState(true);
	const [started, setStarted] = useState(false);
	const [historyOpen, setHistoryOpen] = useState(false);
	const [summaryOpen, setSummaryOpen] = useState(false);
	const [helpOpen, setHelpOpen] = useState(false);
	/** Said once in the setup after a phiên ends, so the lecturer knows it took. */
	const [endedNote, setEndedNote] = useState<string | null>(null);
	const [phase, setPhase] = useState<Phase>('idle');
	const [mood, setMood] = useState<MonsterMood>('idle');
	const [camera, setCamera] = useState<CaptureFrame | null>(null);
	const [highlightId, setHighlightId] = useState<string | null>(null);
	const [current, setCurrent] = useState<{
		catchId: string;
		at: number;
		enrollmentId: string;
		cardId: string | null;
	} | null>(null);
	/** After a missed answer: the student, if any, answering the same question instead. */
	const [assist, setAssist] = useState<{
		volunteer: { enrollmentId: string; turnId: string; at: number } | null;
		/** The missed answer in the history, whose question can still be kept or retired. */
		missedId: string;
		/** The missed answer's Gift: confirmed, waiting to be saved, or none (a guest). */
		gift: 'saved' | 'pending' | null;
	} | null>(null);
	const [saving, setSaving] = useState(false);
	const submitting = useRef(false);
	const [toast, setToast] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);
	const { sessions, openingCpId, openCp, reopened, finalizeCp } = useArenaSessions(data, (text) =>
		setToast({ tone: 'error', text }),
	);
	const [look, setLook] = useState(LOOK_AHEAD);
	const [attackCue, setAttackCue] = useState<ArenaAttackCue | null>(null);
	const timers = useRef<number[]>([]);
	const monsterRef = useRef<HTMLDivElement>(null);
	const hpRef = useRef<HTMLDivElement>(null);
	const { worldRef, suck, layer, shake, flash, pop, sparks, fireworks, release } = fx;
	const boss = arenaBossFor(progress.round, config.bossId);
	const bossSize = useArenaBossSize();
	const { confirm, dialog: confirmDialog } = useAdminConfirm();

	const hosts = useMemo(() => hostSessions(config, sessions), [config, sessions]);
	const allPlayers = useMemo(
		() => [...data.players, ...manualArenaPlayers(config.manualPlayers)],
		[data.players, config.manualPlayers],
	);
	const playersById = useMemo(
		() => new Map(allPlayers.map((player) => [player.enrollmentId, player])),
		[allPlayers],
	);
	/** Everyone on the floor, including students outside the active calling group. */
	const inRoom = useMemo(
		() => [
			...arenaRoster(data.players, hosts, config),
			...manualArenaPlayers(config.manualPlayers),
		],
		[data.players, hosts, config],
	);
	const heroOf = useArenaHeroes({
		players: inRoom,
		heroIds: config.heroIds,
		progress,
		setProgress,
		ready: progressLoaded,
	});
	/** Each student answers once per phiên; the floor still shows everyone. */
	const answered = useMemo(() => answeredArenaIds(progress.history), [progress.history]);
	const inGroup = useMemo(() => callablePlayers(inRoom, config.filter), [inRoom, config.filter]);
	const callable = useMemo(
		() => inGroup.filter((player) => !answered.has(player.enrollmentId)),
		[inGroup, answered],
	);
	const questions = useArenaQuestions(data, config.deckIds, progress.history, setProgress);
	const names = useMemo(() => displayNames(inRoom), [inRoom]);
	const nameOf = (enrollmentId: string) => {
		const player = playersById.get(enrollmentId);
		return names.get(enrollmentId) ?? player?.givenName ?? '';
	};
	const results = useMemo(() => arenaResults(progress.history), [progress.history]);

	// Restore this browser's choices once, after hydration. Sessions always
	// start at each class's default (today's), so they are not restored.
	useEffect(() => {
		setConfig(initialConfig(data, initialClassId, loadConfig(courseId)));
		setRestored(true);
		// Only on first load: later data changes come from the lecturer's own edits.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	useEffect(() => {
		if (restored) saveConfig(courseId, config, data.todayIso);
	}, [config, courseId, data.todayIso, restored]);

	// The course's open phiên, if any: who was called, boss HP and history.
	useEffect(() => {
		const stored = loadProgress(courseId);
		setProgress(stored);
		if (stored.hp === 0) {
			setPhase('victory');
			setMood('defeated');
		}
		setProgressLoaded(true);
	}, [courseId]);

	useEffect(() => {
		if (progressLoaded) saveProgress(courseId, progress);
	}, [progress, progressLoaded, courseId]);

	useEffect(() => () => timers.current.forEach((timer) => window.clearTimeout(timer)), []);

	useEffect(() => {
		if (!toast) return;
		const timer = window.setTimeout(() => setToast(null), 3200);
		return () => window.clearTimeout(timer);
	}, [toast]);

	// Attendance is taken on another tab: read it again on request and on return.
	const router = useRouter();
	const [refreshing, startRefresh] = useTransition();
	const refresh = useCallback(() => startRefresh(() => router.refresh()), [router]);
	useEffect(() => {
		if (!setupOpen) return;
		const onReturn = () => {
			if (document.visibilityState === 'visible') refresh();
		};
		document.addEventListener('visibilitychange', onReturn);
		return () => document.removeEventListener('visibilitychange', onReturn);
	}, [setupOpen, refresh]);

	const hunt = useArenaHunt({ fx, monsterRef, setCamera, setLook, setMood });

	const later = useCallback((ms: number, run: () => void) => {
		timers.current.push(window.setTimeout(run, ms));
	}, []);

	const cp = useArenaCp({ playersById, hosts, sessions, setProgress, onToast: setToast });

	const turnLog = useArenaTurnLog({
		courseId,
		progress,
		setProgress,
		ready: progressLoaded,
		onGradeSaved: (entry, grade, message) => {
			if (grade.kind === 'cp' && entry.cpAfter != null)
				cp.remember(grade.sessionId, entry.enrollmentId, entry.cpAfter);
			setToast({ tone: 'ok', text: `Đã lưu lại · ${message}` });
		},
		onGradeRefused: (entry, message) => {
			const what = entry.pendingGrade?.kind === 'gift' ? 'Gift' : 'CP';
			if (what === 'CP')
				setProgress((previous) => ({
					...previous,
					history: previous.history.map((item) =>
						item.id === entry.id ? { ...item, pendingGrade: undefined, saveError: message } : item,
					),
				}));
			setToast({ tone: 'error', text: `Không ghi được ${what} cho ${entry.name}: ${message}` });
		},
	});

	/** Call a random student, or the one the lecturer named. */
	function startHunt(chosenId?: string) {
		if (phase !== 'idle' || !progressLoaded) return;
		const eligibleIds = callable.map((player) => player.enrollmentId);
		// Students the rule or the roster let in since the last draw join the order at random.
		const waiting = admitToBag(progress.bag, eligibleIds);
		const draw =
			chosenId && eligibleIds.includes(chosenId)
				? { picked: chosenId, bag: waiting.filter((id) => id !== chosenId) }
				: drawFromBag(waiting, eligibleIds, progress.lastPicked);
		if (!draw.picked) return;
		const picked = draw.picked;
		const cardId = drawCard(questions.availableIds, questions.hidden);
		setProgress((previous) => ({
			...previous,
			bag: draw.bag,
			lastPicked: picked,
		}));
		setPhase('hunting');
		setMood('idle');
		const open = () => {
			setCurrent({
				catchId: window.crypto.randomUUID(),
				at: Date.now(),
				enrollmentId: picked,
				cardId,
			});
			setHighlightId(picked);
			setPhase('caught');
			setMood('idle');
			playArenaSound('reveal');
		};
		if (reducedMotion) open();
		else hunt.play(picked, open);
	}

	function makeEntry(
		result: ArenaResult,
		extra: Partial<ArenaHistoryEntry> = {},
	): ArenaHistoryEntry {
		const volunteer = assist?.volunteer;
		const turn = current!;
		const enrollmentId = volunteer?.enrollmentId ?? turn.enrollmentId;
		const player = playersById.get(enrollmentId);
		return {
			id: volunteer?.turnId ?? (result === 'skip' ? window.crypto.randomUUID() : turn.catchId),
			at: volunteer?.at ?? turn.at,
			enrollmentId,
			name: player ? fullName(player) : '',
			cardId: turn.cardId,
			result,
			...(player && isManualPlayer(player.enrollmentId) && player.group
				? { group: player.group }
				: {}),
			...extra,
		};
	}

	function record(entry: ArenaHistoryEntry) {
		setProgress((previous) => ({ ...previous, history: [...previous.history, entry] }));
	}

	function finishTurn(nextMood: MonsterMood, hpDelta: number) {
		const hp = Math.max(0, Math.min(ARENA_MAX_HP, progress.hp + hpDelta));
		const monster = monsterRef.current;
		const attackerId = assist?.volunteer?.enrollmentId ?? current?.enrollmentId;
		setAssist(null);
		const attacker = attackerId ? playersById.get(attackerId) : null;
		const hero = hpDelta < 0 && attacker ? heroOf(attacker) : null;
		const streak = passStreak(progress.history) + 1;
		const power: StrikePower = hp === 0 ? 3 : streak >= 2 ? 2 : 1;
		setCurrent(null);
		setHighlightId(null);
		setLook(LOOK_AHEAD);
		release();
		// Null when nothing is drawn (reduced motion): the hit then lands at once.
		const shot = hero && attackerId ? fx.strike(attackerId, monster, hero, power) : null;
		const impact = () => {
			setProgress((previous) => ({ ...previous, hp }));
			setMood(nextMood);
			if (hpDelta < 0) {
				shake('hard');
				flash('white');
				pop('−1', 'damage', monster);
				sparks(monster, 'damage', power === 3 ? 90 : 46, hero?.accent);
				playArenaSound(power === 3 ? 'finisher' : 'hit');
				hpRef.current?.animate?.(
					[
						{ transform: 'translateX(-6px)' },
						{ transform: 'translateX(6px)' },
						{ transform: 'translateX(-3px)' },
						{ transform: 'none' },
					],
					{ duration: 260 },
				);
				if (streak >= 2 && hp > 0) {
					pop(`COMBO ×${streak}`, 'gold', monster, -0.08);
					playArenaSound('combo', streak);
				}
			} else {
				playArenaSound('laugh');
				if (hp !== progress.hp) {
					pop('+1', 'heal', monster);
					flash('heal');
					playArenaSound('heal');
				}
			}
			if (hp === 0) {
				const victory = () => {
					setPhase('victory');
					setMood('defeated');
					fireworks();
					playArenaSound('victory');
				};
				if (shot) later(500, victory);
				else victory();
				return;
			}
			if (shot) later(STRIKE_MS.end - STRIKE_MS.impact, () => setPhase('idle'));
			else setPhase('idle');
			later(1100, () => setMood('idle'));
		};
		if (shot && attackerId) {
			setPhase('attacking');
			setAttackCue({ enrollmentId: attackerId, sequence: Date.now(), ...shot });
			playArenaSound('charge');
			later(STRIKE_MS.launch, () => playArenaSound('launch'));
			later(STRIKE_MS.impact, impact);
			later(STRIKE_MS.end, () => setAttackCue(null));
		} else {
			impact();
		}
	}

	async function gradeTurn(
		result: 'pass' | 'fail',
		level: ArenaAwardLevel | 0 = 0,
		fate: ArenaCardFate = result === 'pass' ? 'hide' : 'keep',
	) {
		if (!current || submitting.current) return;
		// While a missed question is open to the class, only a chosen volunteer can be graded.
		if (assist && (!assist.volunteer || result !== 'pass')) return;
		const id = assist?.volunteer?.enrollmentId ?? current.enrollmentId;
		const manual = isManualPlayer(id);
		const name = nameOf(id);
		const target = cp.sessionFor(id);
		const pass = result === 'pass';
		const savesCp = pass && !manual && level > 0;
		if (savesCp && !target) {
			setToast({ tone: 'error', text: 'Không có buổi chấm CP phù hợp cho sinh viên này.' });
			return;
		}
		let entry = makeEntry(result, { card: fate, ...(pass && !manual ? { award: level } : {}) });
		// Only a choice that differs from the usual one (a pass hides, a miss keeps) is worth a word.
		const fateNote =
			current.cardId && fate !== (pass ? 'hide' : 'keep')
				? fate === 'hide'
					? ' · đã ẩn câu'
					: ' · giữ câu'
				: '';
		const grade = savesCp
			? { kind: 'cp' as const, sessionId: target!.id }
			: !pass && !manual
				? { kind: 'gift' as const }
				: null;
		if (grade) {
			submitting.current = true;
			setSaving(true);
			try {
				const saved = await saveArenaGrade(courseId, entry, grade, name);
				entry = saved.entry;
				if (target && entry.cpAfter != null) {
					const points = entry.cpAfter;
					cp.remember(target.id, id, points);
				}
				setToast({ tone: 'ok', text: saved.message + fateNote });
			} catch (error) {
				// Refused (CP locked, student removed…): the card stays open to choose again.
				if (!saveMayHaveLanded(error)) {
					setToast({
						tone: 'error',
						text: pass ? errorMessage(error) : `Chưa ghi Gift: ${errorMessage(error)}`,
					});
					return;
				}
				// No answer: the grade may have landed. Keep the turn and let the log send
				// it again with the same id, so the class can go on and nothing counts twice.
				entry = { ...entry, pendingGrade: grade };
				setToast({
					tone: 'error',
					text: `${name}: chưa xác nhận ${pass ? 'CP' : 'Gift'} (${errorMessage(error)}). Máy sẽ tự lưu lại.`,
				});
			} finally {
				submitting.current = false;
				setSaving(false);
			}
		} else {
			if (pass && !manual && target) entry.cpBefore = entry.cpAfter = cp.cpFor(id);
			setToast({
				tone: 'ok',
				text: `${name}: ${manual ? 'đạt' : 'không điểm, CP giữ nguyên'}${fateNote}`,
			});
		}
		record(entry);
		// A missed question goes to the class before the boss heals.
		if (!pass && inRoom.length > 1) {
			setAssist({
				volunteer: null,
				missedId: entry.id,
				gift: entry.pendingGrade ? 'pending' : grade ? 'saved' : null,
			});
			setToast(null);
			return;
		}
		finishTurn(pass ? 'hurt' : 'laugh', pass ? -1 : 1);
	}

	function pickVolunteer(enrollmentId: string | null) {
		if (!assist || submitting.current) return;
		setAssist({
			...assist,
			volunteer: enrollmentId ? { enrollmentId, turnId: newAssistTurnId(), at: Date.now() } : null,
		});
	}

	/** Nobody answered the missed question: the boss heals as after any miss. */
	function endAssist() {
		if (assist && !submitting.current) finishTurn('laugh', 1);
	}

	/** The caught student keeps their turn and the card goes back unused. */
	function giveTurnBack() {
		if (!current || assist || submitting.current) return;
		const { enrollmentId } = current;
		const eligibleIds = callable.map((player) => player.enrollmentId);
		setProgress((previous) => ({
			...previous,
			bag: returnToBag(previous.bag, eligibleIds, enrollmentId),
		}));
		setCurrent(null);
		setHighlightId(null);
		setLook(LOOK_AHEAD);
		release();
		setPhase('idle');
	}

	function handleChooseStudent(enrollmentId: string) {
		if (!current || assist || submitting.current) return;
		if (enrollmentId === current.enrollmentId) return;
		if (!callable.some((player) => player.enrollmentId === enrollmentId)) return;
		record(makeEntry('skip'));
		const eligibleIds = callable.map((player) => player.enrollmentId);
		const returnedBag = returnToBag(progress.bag, eligibleIds, current.enrollmentId);
		setProgress((previous) => ({
			...previous,
			bag: returnedBag.filter((id) => id !== enrollmentId),
			lastPicked: enrollmentId,
		}));
		setCurrent({
			catchId: window.crypto.randomUUID(),
			at: Date.now(),
			enrollmentId,
			cardId:
				current.cardId && !questions.hidden.has(current.cardId)
					? current.cardId
					: drawCard(questions.availableIds, questions.hidden),
		});
		setHighlightId(enrollmentId);
		setLook(lookToward(monsterRef.current, enrollmentId));
		playArenaSound('reveal');
	}

	function handleNextCard() {
		if (!current || assist || submitting.current) return;
		const cardId = drawCard(
			questions.availableIds.filter((id) => id !== current.cardId),
			questions.hidden,
		);
		if (cardId) setCurrent({ ...current, cardId });
	}

	/** The boss drops in: name banner, a thud and a shake as it lands. */
	function bossIntro(round: number) {
		fx.announce(`Boss ${round}`, arenaBossFor(round, config.bossId).name);
		playArenaSound('boss');
		later(420, () => shake('hard'));
	}

	function newBoss() {
		setProgress((previous) => ({ ...previous, hp: ARENA_MAX_HP, round: previous.round + 1 }));
		setMood('idle');
		setPhase('idle');
		bossIntro(progress.round + 1);
	}

	async function resetProgress() {
		const ok = await confirm({
			title: 'Chơi lại từ Boss 1?',
			description:
				'Đặt lại Boss và thứ tự gọi trong phiên này. Ai đã trả lời và các câu đã ẩn vẫn giữ nguyên.',
			confirmLabel: 'Chơi lại',
		});
		if (!ok) return;
		setProgress((previous) => ({
			...emptyProgress(),
			startedAt: previous.startedAt,
			history: previous.history,
		}));
		setPhase('idle');
		setMood('idle');
	}

	/**
	 * The only way a phiên ends: after the summary and a confirmation that
	 * names what is lost. Points already saved stay; the next game starts fresh.
	 */
	async function endPhien() {
		if (turnLog.pending) return;
		const ok = await confirm({
			title: 'Kết thúc phiên này?',
			description: `${phienLabel(progress)}. Sau khi kết thúc, phiên này đóng hẳn: lần sau là phiên mới, mọi bạn được gọi lại từ đầu và các câu đã ẩn hiện lại. CP và Gift đã ghi vẫn giữ nguyên.`,
			confirmLabel: 'Kết thúc phiên',
			cancelLabel: 'Chưa, quay lại',
			tone: 'danger',
			confirmDelaySeconds: 2,
		});
		if (!ok) return;
		setProgress(emptyProgress());
		setSummaryOpen(false);
		setHistoryOpen(false);
		setPhase('idle');
		setMood('idle');
		setStarted(false);
		setSetupOpen(true);
		setEndedNote(`Đã kết thúc ${phienLabel(progress).replace('Phiên', 'phiên')}.`);
	}

	function closeSetup() {
		if (!started && callable.length === 0) return;
		setSetupOpen(false);
		setStarted(true);
		setEndedNote(null);
		if (progress.startedAt == null)
			setProgress((previous) => ({ ...previous, startedAt: previous.startedAt ?? Date.now() }));
		if (!started && phase === 'idle') bossIntro(progress.round);
	}

	/** Everyone the call rule allows has answered: the summary is the next step. */
	const finished = inGroup.length > 0 && callable.length === 0;
	useArenaKeyboard({
		setupOpen,
		onCloseSetup: started ? closeSetup : undefined,
		paused: summaryOpen || helpOpen,
		historyOpen,
		onCloseHistory: () => setHistoryOpen(false),
		phase,
		onHunt: () => startHunt(),
		onSkipHunt: hunt.skip,
		onVictory: finished ? () => setSummaryOpen(true) : newBoss,
		onHelp: () => setHelpOpen(true),
	});

	const failedPlayer = current ? (playersById.get(current.enrollmentId) ?? null) : null;
	/** The student on the question card: the volunteer once one is chosen. */
	const caughtPlayer =
		(assist?.volunteer ? playersById.get(assist.volunteer.enrollmentId) : failedPlayer) ?? null;
	const caughtCard = current?.cardId ? (questions.byId.get(current.cardId) ?? null) : null;
	const caughtCpSession = caughtPlayer ? cp.sessionFor(caughtPlayer.enrollmentId) : null;
	const canHunt = phase === 'idle' && callable.length > 0 && progressLoaded;
	const caughtDeck = caughtCard
		? data.decks.find((deck) => deck.deckId === caughtCard.deckId)
		: null;
	const streak = passStreak(progress.history);
	const classLabel = arenaClassLabel(data, config.classIds);
	const missedTurn = assist
		? (progress.history.find((entry) => entry.id === assist.missedId) ?? null)
		: null;
	const missedFate = missedTurn ? arenaCardFate(missedTurn) : null;
	const enraged = progress.hp <= LOW_HP && phase !== 'victory';

	return (
		<div className={styles.arena} data-phase={phase}>
			<div className={styles.world} ref={worldRef}>
				<ArenaTopBar
					classLabel={`${data.course.courseCode} · ${config.classIds.length ? `Lớp ${classLabel}` : classLabel}${hosts.length ? ` · Tuần ${hosts[0]!.weekNumber}` : ''}`}
					classHref={routes.mySpaceTeachingCourse(courseId)}
					hp={progress.hp}
					round={progress.round}
					bossName={boss.name}
					low={enraged}
					hpRef={hpRef}
					settingsDisabled={phase === 'hunting' || phase === 'caught' || phase === 'attacking'}
					onSettings={() => setSetupOpen(true)}
					onHelp={() => setHelpOpen(true)}
					calledCount={answered.size}
					calledTotal={answered.size + callable.length}
					historyOpen={historyOpen}
					onToggleHistory={() => setHistoryOpen((open) => !open)}
					allAnswered={finished}
					onEnd={() => setSummaryOpen(true)}
					onExit={answered.size || reopened.length ? () => setSummaryOpen(true) : undefined}
				/>

				<main className={styles.stage}>
					<div
						className={styles.monsterZone}
						style={{ '--boss-size': `${bossSize}px` } as CSSProperties}
					>
						<ArenaHall hp={progress.hp} />
						{enraged && progress.hp > 0 && (
							<span className={styles.lastStand}>Còn {progress.hp} đòn</span>
						)}
						<div
							key={`${progress.round}-${started}-${boss.id}`}
							ref={monsterRef}
							className={styles.monsterEntry}
						>
							<ArenaMonster mood={mood} size={bossSize} boss={boss} enraged={enraged} look={look} />
						</div>
						{streak >= 2 && phase !== 'victory' ? (
							<span key={streak} className={styles.combo}>
								Combo ×{streak}
							</span>
						) : null}
					</div>
					<ArenaFloor
						players={inRoom}
						highlightId={highlightId}
						caughtId={phase === 'caught' ? (current?.enrollmentId ?? null) : null}
						hunting={phase === 'hunting'}
						camera={camera}
						results={results}
						names={names}
						suck={suck}
						attackCue={attackCue}
						heroOf={heroOf}
					/>
					<ArenaActionBar
						room={inRoom}
						heroOf={heroOf}
						phase={phase}
						canHunt={canHunt}
						callable={callable}
						groupSize={inGroup.length}
						questionsLabel={
							questions.cards.length
								? `${questions.availableIds.length}/${questions.cards.length} câu còn lại`
								: 'Bạn tự đặt câu hỏi'
						}
						onHunt={() => startHunt()}
						onSkipHunt={hunt.skip}
						onCall={startHunt}
						onSummary={() => setSummaryOpen(true)}
						onSettings={() => setSetupOpen(true)}
					/>
					{historyOpen ? (
						<ArenaHistory
							entries={progress.history}
							questionText={questions.questionText}
							retryingId={cp.retryingId}
							onRetry={cp.retry}
							onSetCardFate={questions.setFate}
							courseId={courseId}
							todayIso={data.todayIso}
							sync={turnLog}
							onReset={
								phase === 'idle' || phase === 'victory' ? () => void resetProgress() : undefined
							}
							onClose={() => setHistoryOpen(false)}
						/>
					) : null}
				</main>
			</div>

			<AnimatePresence>
				{phase === 'caught' && caughtPlayer ? (
					<ArenaCaught
						key={current?.catchId}
						player={caughtPlayer}
						character={heroOf(caughtPlayer)}
						boss={boss}
						card={caughtCard}
						deckLabel={caughtDeck ? caughtDeck.lessonLabel || caughtDeck.title : ''}
						cpNow={cp.cpFor(caughtPlayer.enrollmentId)}
						manual={isManualPlayer(caughtPlayer.enrollmentId)}
						saving={saving}
						canChangeCard={questions.availableIds.some((id) => id !== current?.cardId)}
						cardsExhausted={questions.cards.length > 0 && questions.availableIds.length === 0}
						cpSession={caughtCpSession}
						openingCp={openingCpId === caughtCpSession?.id}
						onOpenCp={openCp}
						askedAgain={Boolean(current?.cardId && questions.kept.has(current.cardId))}
						onPass={(level, fate) => void gradeTurn('pass', level, fate)}
						onBarePass={(fate) => void gradeTurn('pass', 0, fate)}
						onFail={(fate) => void gradeTurn('fail', 0, fate)}
						onChooseStudent={handleChooseStudent}
						otherPlayers={callable.filter(
							(player) => player.enrollmentId !== caughtPlayer.enrollmentId,
						)}
						onNextCard={handleNextCard}
						onClose={giveTurnBack}
						assist={
							assist && failedPlayer
								? {
										failedName: nameOf(failedPlayer.enrollmentId),
										candidates: inRoom.filter((player) => player !== failedPlayer),
										picked: Boolean(assist.volunteer),
										gift: assist.gift,
										onPick: pickVolunteer,
										onRepick: () => pickVolunteer(null),
										onEnd: endAssist,
										keep: missedFate && missedFate === 'keep',
										onKeep: (keep) => questions.setFate(assist.missedId, keep ? 'keep' : 'hide'),
									}
								: null
						}
					/>
				) : null}
				{phase === 'victory' ? (
					<ArenaVictory
						round={progress.round}
						bossName={boss.name}
						finished={finished}
						onNewBoss={newBoss}
						onSummary={() => setSummaryOpen(true)}
					/>
				) : null}
			</AnimatePresence>

			{layer}

			{toast ? (
				<div className={styles.toast} data-tone={toast.tone} role="status">
					{toast.text}
				</div>
			) : null}

			{setupOpen ? (
				<ArenaSetup
					data={data}
					config={config}
					sessions={sessions}
					hosts={hosts}
					roster={inRoom}
					answered={answered}
					started={started}
					openPhien={progress.history.length ? phienLabel(progress) : null}
					endedPhien={endedNote}
					onReviewPhien={() => setSummaryOpen(true)}
					openingCpId={openingCpId}
					onChange={setConfig}
					onOpenCp={openCp}
					onFinalizeCp={(sessionId) => void finalizeCp(sessionId)}
					refreshing={refreshing}
					onRefresh={refresh}
					onHelp={() => setHelpOpen(true)}
					onDone={closeSetup}
					onClose={started ? closeSetup : undefined}
					exitHref={routes.mySpaceTeachingCourse(courseId)}
				/>
			) : null}
			{summaryOpen ? (
				<ArenaSummary
					title={`Kiểm tra bài cũ · ${data.course.courseCode} · ${classLabel} · ${data.todayIso}`}
					sync={turnLog}
					players={inRoom}
					progress={progress}
					names={names}
					classHref={routes.mySpaceTeachingCourse(courseId)}
					phien={phienLabel(progress)}
					finished={finished}
					reopenedCp={
						<ArenaReopenedCp
							data={data}
							sessions={reopened}
							busyId={openingCpId}
							saving={turnLog.pending > 0}
							onFinalize={(sessionId) => void finalizeCp(sessionId)}
						/>
					}
					onContinue={() => setSummaryOpen(false)}
					onEndPhien={() => void endPhien()}
				/>
			) : null}
			{helpOpen ? <ArenaHelp onClose={() => setHelpOpen(false)} /> : null}
			{confirmDialog}
		</div>
	);
}
