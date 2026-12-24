import {
	buildArenaRoster,
	DEFAULT_ARENA_GROUP_FILTER,
	matchesGroupFilter,
	type ArenaGroup,
	type ArenaGroupFilter,
} from '@/features/teaching/domain/recallArena';
import { ARENA_BOSSES } from './arenaBosses';
import { ARENA_CHARACTERS } from './arenaCharacters';

import type {
	RecallArenaData,
	RecallArenaPlayer,
	TeachingSessionRecord,
} from '@/features/teaching/types';

export const ARENA_MAX_HP = 10;

/** Correct answers in a row up to now; a skipped student does not break it. */
export function passStreak(history: readonly ArenaHistoryEntry[]) {
	let streak = 0;
	for (let index = history.length - 1; index >= 0; index -= 1) {
		const result = history[index]!.result;
		if (result === 'fail') break;
		if (result === 'pass') streak += 1;
	}
	return streak;
}

export type ArenaResult = 'pass' | 'fail' | 'skip';

/** What a graded turn writes: CP for a pass in a session, or one Gift for a miss. */
export type ArenaGrade = { kind: 'cp'; sessionId: string } | { kind: 'gift' };

/**
 * A turn id that starts with this marks an answer given in place of a
 * student who missed the question. The id is all the server keeps of a turn's
 * kind, so the marker survives a reload and reaches other browsers.
 */
const ASSIST_ID_PREFIX = 'assist:';

export function newAssistTurnId() {
	return `${ASSIST_ID_PREFIX}${window.crypto.randomUUID()}`;
}

export function isAssistTurn(entry: Pick<ArenaHistoryEntry, 'id'>) {
	return entry.id.startsWith(ASSIST_ID_PREFIX);
}

/**
 * What happens to the question after a grade: hidden for the rest of the day
 * (answered, or the lecturer explained it) or kept to be asked again.
 */
export type ArenaCardFate = 'hide' | 'keep';

/**
 * The fate of the turn's question, or null for a turn that did not use one.
 * Turns saved before the lecturer could choose, or by another browser, follow
 * the old rule: a pass hides the question, a miss keeps it.
 */
export function arenaCardFate(entry: ArenaHistoryEntry): ArenaCardFate | null {
	if (!entry.cardId || entry.result === 'skip') return null;
	return entry.card ?? (entry.result === 'pass' ? 'hide' : 'keep');
}

/** Each question's latest graded turn today: that turn decides its fate. */
export function latestCardTurns(history: readonly ArenaHistoryEntry[]) {
	const latest = new Map<string, ArenaHistoryEntry>();
	for (const entry of history) {
		if (arenaCardFate(entry)) latest.set(entry.cardId!, entry);
	}
	return latest;
}

/** Questions taken out of today's game. */
export function hiddenArenaCards(history: readonly ArenaHistoryEntry[]) {
	const ids = new Set<string>();
	for (const [cardId, entry] of latestCardTurns(history)) {
		if (arenaCardFate(entry) === 'hide') ids.add(cardId);
	}
	return ids;
}

/** Questions already asked today and kept: asked again, they get a "Hỏi lại" badge. */
export function keptArenaCards(history: readonly ArenaHistoryEntry[]) {
	const ids = new Set<string>();
	for (const [cardId, entry] of latestCardTurns(history)) {
		if (arenaCardFate(entry) === 'keep') ids.add(cardId);
	}
	return ids;
}

/**
 * A student's own graded turn: they were called and passed or missed. A
 * skipped turn and an answer given in place of someone else are not one.
 */
export function isOwnTurn(entry: ArenaHistoryEntry) {
	return entry.result !== 'skip' && !isAssistTurn(entry);
}

/**
 * Students who were called and answered in this phiên, pass or fail. Each
 * student is called once per phiên. Answering in place of a classmate is a
 * bonus: it does not use up the volunteer's own turn.
 */
export function answeredArenaIds(history: readonly ArenaHistoryEntry[]) {
	const ids = new Set<string>();
	for (const entry of history) {
		if (isOwnTurn(entry)) ids.add(entry.enrollmentId);
	}
	return ids;
}

/** How each student did on their own turn, for the mark above their head. */
export function arenaResults(history: readonly ArenaHistoryEntry[]) {
	const results = new Map<string, 'pass' | 'fail'>();
	for (const entry of history) {
		if (isOwnTurn(entry)) results.set(entry.enrollmentId, entry.result as 'pass' | 'fail');
	}
	return results;
}

export interface ArenaHistoryEntry {
	id: string;
	at: number;
	enrollmentId: string;
	name: string;
	cardId: string | null;
	result: ArenaResult;
	/**
	 * The lecturer's choice for the question, kept in this browser only. Unset
	 * means the default for the result (see `arenaCardFate`).
	 */
	card?: ArenaCardFate;
	/** CP level the lecturer chose for a pass. */
	award?: number;
	/** The week's CP before this pass, so the summary can show what was added. */
	cpBefore?: number;
	/** CP saved for the week after the pass, when the save succeeded. */
	cpAfter?: number;
	/** Gift count returned by the server after a missed answer. */
	giftAfter?: number;
	saveError?: string;
	/**
	 * A CP or Gift grade whose save did not answer (offline, timeout, server
	 * error). The turn log sends it again with the same id until the server
	 * confirms, so a grade that did land is never applied twice.
	 */
	pendingGrade?: ArenaGrade;
	/** Group of a player typed in by hand, kept so the server log has it. */
	group?: ArenaGroup;
	/** True once the server has this turn in the course's arena log. */
	synced?: boolean;
}

/**
 * One phiên (a class's check, from "Vào trận" to "Kết thúc phiên"): who was
 * called, the questions hidden, boss and history. Kept in this browser until
 * the lecturer ends it, so a reload, a closed tab or the next day never ends it.
 */
export interface ArenaProgress {
	/** When the lecturer entered the game; null before the phiên has begun. */
	startedAt: number | null;
	bag: string[];
	lastPicked: string | null;
	hp: number;
	round: number;
	history: ArenaHistoryEntry[];
	/** Hero handed to each student in this phiên, spread evenly over the cast. */
	heroes: Record<string, string>;
}

export interface ArenaConfig {
	/** Classes in the room, in the order they were ticked. */
	classIds: string[];
	/** The session played for each ticked class. */
	sessionByClass: Record<string, string>;
	filter: ArenaGroupFilter;
	/** Lessons the questions come from. Empty means "ask your own question". */
	deckIds: string[];
	/** Students added by hand, for example a make-up student from another class. */
	guestIds: string[];
	/** Players who are not enrolled in this course, kept only in this browser for today. */
	manualPlayers: ArenaManualPlayer[];
	/** Students in the room the lecturer took out of the game. */
	excludedIds: string[];
	/** Heroes handed out to students. Empty means the whole catalogue. */
	heroIds: string[];
	/** The boss every round, or null to let the bosses take turns. */
	bossId: string | null;
}

export interface ArenaManualPlayer {
	id: string;
	name: string;
	group: ArenaGroup;
}

const MANUAL_ID_PREFIX = 'arena-manual:';

export function isManualPlayer(id: string) {
	return id.startsWith(MANUAL_ID_PREFIX);
}

export function newManualPlayer(name: string, group: ArenaGroup): ArenaManualPlayer {
	return {
		id: `${MANUAL_ID_PREFIX}${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`,
		name: name.trim(),
		group,
	};
}

function validManualPlayers(value: unknown): ArenaManualPlayer[] {
	if (!Array.isArray(value)) return [];
	const seen = new Set<string>();
	return value.filter((item): item is ArenaManualPlayer => {
		if (!item || typeof item !== 'object') return false;
		const player = item as Partial<ArenaManualPlayer>;
		if (
			typeof player.id !== 'string' ||
			!isManualPlayer(player.id) ||
			seen.has(player.id) ||
			typeof player.name !== 'string' ||
			!player.name.trim() ||
			player.name.length > 80 ||
			(player.group !== 'CHALLENGE' && player.group !== 'SUPPORT')
		)
			return false;
		seen.add(player.id);
		return true;
	});
}

/** Adapt a manually entered name to the same game model, without a real enrollment. */
export function manualArenaPlayers(players: readonly ArenaManualPlayer[]): RecallArenaPlayer[] {
	return players.map(({ id, name, group }) => {
		const parts = name.trim().split(/\s+/);
		const givenName = parts.pop() ?? '';
		return {
			enrollmentId: id,
			classId: '',
			tutorialClassId: null,
			enrolledFromWeek: 0,
			studentCode: id,
			familyName: parts.join(' '),
			givenName,
			group,
			attendance: {},
			cp: {},
		};
	});
}

/** What a browser remembers between visits. Players only count for the same day. */
interface StoredArenaConfig extends Partial<ArenaConfig> {
	savedOn?: string;
}

/**
 * The open phiên in words, for the setup banner and the end confirmation:
 * "Phiên bắt đầu 14:05 · 6 lượt", with the date when it began on another day.
 */
export function phienLabel(
	progress: Pick<ArenaProgress, 'startedAt' | 'history'>,
	now = Date.now(),
): string {
	const turns = progress.history.filter((entry) => entry.result !== 'skip').length;
	if (progress.startedAt == null) return `Phiên đang mở · ${turns} lượt`;
	const zone = { timeZone: 'Asia/Ho_Chi_Minh' } as const;
	const time = new Date(progress.startedAt).toLocaleTimeString('vi-VN', {
		...zone,
		hour: '2-digit',
		minute: '2-digit',
	});
	const day = (at: number) => new Date(at).toLocaleDateString('vi-VN', zone);
	const date = day(progress.startedAt) === day(now) ? '' : ` ngày ${day(progress.startedAt)}`;
	return `Phiên bắt đầu ${time}${date} · ${turns} lượt`;
}

export function emptyProgress(): ArenaProgress {
	return {
		startedAt: null,
		bag: [],
		lastPicked: null,
		hp: ARENA_MAX_HP,
		round: 1,
		history: [],
		heroes: {},
	};
}

/** The open phiên of a course, if any. Only "Kết thúc phiên" clears it. */
const PROGRESS_KEY = (courseId: string) => `recall-arena:v3:phien:${courseId}`;
const CONFIG_KEY = (courseId: string) => `recall-arena:v2:config:${courseId}`;

function readJson<T>(key: string): T | null {
	try {
		const raw = window.localStorage.getItem(key);
		return raw ? (JSON.parse(raw) as T) : null;
	} catch {
		return null;
	}
}

function writeJson(key: string, value: unknown) {
	try {
		window.localStorage.setItem(key, JSON.stringify(value));
	} catch {
		// Private mode or full storage: the game still works, it just forgets on reload.
	}
}

export function loadProgress(courseId: string): ArenaProgress {
	const stored = readJson<Partial<ArenaProgress>>(PROGRESS_KEY(courseId));
	if (!stored) return emptyProgress();
	return {
		...emptyProgress(),
		startedAt: typeof stored.startedAt === 'number' ? stored.startedAt : null,
		bag: stored.bag ?? [],
		lastPicked: stored.lastPicked ?? null,
		hp: stored.hp ?? ARENA_MAX_HP,
		round: stored.round ?? 1,
		history: Array.isArray(stored.history) ? stored.history : [],
		heroes: validHeroes(stored.heroes),
	};
}

function validHeroes(value: unknown): Record<string, string> {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
	return Object.fromEntries(
		Object.entries(value).filter((pair): pair is [string, string] => typeof pair[1] === 'string'),
	);
}

export function saveProgress(courseId: string, progress: ArenaProgress) {
	writeJson(PROGRESS_KEY(courseId), progress);
}

export function loadConfig(courseId: string): StoredArenaConfig | null {
	return readJson<StoredArenaConfig>(CONFIG_KEY(courseId));
}

export function saveConfig(courseId: string, config: ArenaConfig, todayIso: string) {
	writeJson(CONFIG_KEY(courseId), { ...config, savedOn: todayIso } satisfies StoredArenaConfig);
}

function onlyKnown(ids: unknown, known: ReadonlySet<string>): string[] {
	return Array.isArray(ids)
		? [...new Set(ids.filter((id): id is string => typeof id === 'string' && known.has(id)))]
		: [];
}

/** Lessons switched on for the ticked classes, in course order. */
export function enabledDecksFor(data: RecallArenaData, classIds: readonly string[]) {
	const enabled = new Set(
		data.classes
			.filter((item) => classIds.includes(item.id))
			.flatMap((item) => item.enabledDeckIds),
	);
	return data.decks.map((deck) => deck.deckId).filter((id) => enabled.has(id));
}

/**
 * Where a new game starts. Classes: the one the lecturer came from, else the
 * classes meeting today, else the ones ticked last time. Each class plays
 * its default session (today's). The call rule and players added or removed by
 * hand only carry over within the same day. Lessons: last choice, else the lessons the
 * ticked classes have switched on.
 */
export function initialConfig(
	data: RecallArenaData,
	initialClassId: string | null,
	stored: StoredArenaConfig | null,
): ArenaConfig {
	const classIds = new Set(data.classes.map((item) => item.id));
	const playerIds = new Set(data.players.map((player) => player.enrollmentId));
	const deckIds = new Set(data.decks.map((deck) => deck.deckId));
	const today = data.classes
		.filter((item) =>
			item.sessions.some(
				(session) => session.id === item.defaultSessionId && session.heldOn === data.todayIso,
			),
		)
		.map((item) => item.id);
	const remembered = onlyKnown(stored?.classIds, classIds);
	const chosen =
		initialClassId && classIds.has(initialClassId)
			? [initialClassId]
			: today.length
				? today
				: remembered;
	const sameDay = stored?.savedOn === data.todayIso;
	const storedDecks = onlyKnown(stored?.deckIds, deckIds);
	// A changed call rule lasts one day, so a Prince/Princess class is not called by a forgotten setting.
	const filter = sameDay ? stored?.filter : undefined;
	return {
		classIds: chosen,
		sessionByClass: defaultSessions(data, chosen),
		filter:
			filter === 'ALL' || filter === 'CHALLENGE' || filter === 'SUPPORT'
				? filter
				: DEFAULT_ARENA_GROUP_FILTER,
		deckIds: storedDecks.length ? storedDecks : enabledDecksFor(data, chosen),
		guestIds: sameDay ? onlyKnown(stored?.guestIds, playerIds) : [],
		manualPlayers: sameDay ? validManualPlayers(stored?.manualPlayers) : [],
		excludedIds: sameDay ? onlyKnown(stored?.excludedIds, playerIds) : [],
		heroIds: onlyKnown(stored?.heroIds, new Set(ARENA_CHARACTERS.map((hero) => hero.id))),
		bossId: ARENA_BOSSES.some((boss) => boss.id === stored?.bossId) ? stored!.bossId! : null,
	};
}

function defaultSessions(data: RecallArenaData, classIds: readonly string[]) {
	const result: Record<string, string> = {};
	for (const item of data.classes) {
		if (classIds.includes(item.id) && item.defaultSessionId) {
			result[item.id] = item.defaultSessionId;
		}
	}
	return result;
}

/** Tick or untick a class; a newly ticked class plays its default session. */
export function toggleClass(config: ArenaConfig, data: RecallArenaData, classId: string) {
	if (config.classIds.includes(classId)) {
		const sessionByClass = { ...config.sessionByClass };
		delete sessionByClass[classId];
		return {
			...removeClassGuests(config, data, classId),
			classIds: config.classIds.filter((id) => id !== classId),
			sessionByClass,
		};
	}
	return {
		...config,
		classIds: [...config.classIds, classId],
		sessionByClass: { ...config.sessionByClass, ...defaultSessions(data, [classId]) },
	};
}

/** Every student who belongs to a session, whatever their attendance. */
export function enrolledAt(
	players: readonly RecallArenaPlayer[],
	session: Pick<TeachingSessionRecord, 'classId' | 'tutorialClassId' | 'weekNumber'>,
) {
	return players.filter(
		(player) =>
			player.classId === session.classId &&
			player.tutorialClassId === session.tutorialClassId &&
			player.enrolledFromWeek <= session.weekNumber,
	);
}

/** Let a whole class play before (or without) taking attendance. */
export function addWholeClass(
	config: ArenaConfig,
	data: Pick<RecallArenaData, 'players'>,
	session: TeachingSessionRecord,
): ArenaConfig {
	const ids = new Set(enrolledAt(data.players, session).map((player) => player.enrollmentId));
	return {
		...config,
		guestIds: [...new Set([...config.guestIds, ...ids])],
		excludedIds: config.excludedIds.filter((id) => !ids.has(id)),
	};
}

/** Take a class's hand-added students out again. */
export function removeClassGuests(
	config: ArenaConfig,
	data: Pick<RecallArenaData, 'players'>,
	classId: string,
): ArenaConfig {
	const ids = new Set(
		data.players.filter((player) => player.classId === classId).map((item) => item.enrollmentId),
	);
	return { ...config, guestIds: config.guestIds.filter((id) => !ids.has(id)) };
}

/** The chosen session of each ticked class, in class order; classes without one are skipped. */
export function hostSessions(
	config: ArenaConfig,
	sessions: readonly TeachingSessionRecord[],
): TeachingSessionRecord[] {
	const byId = new Map(sessions.map((session) => [session.id, session]));
	return config.classIds
		.map((classId) => byId.get(config.sessionByClass[classId] ?? ''))
		.filter((session): session is TeachingSessionRecord => Boolean(session));
}

/** Everyone on the floor: in the room at a chosen session, plus guests, minus removed. */
export function arenaRoster(
	players: readonly RecallArenaPlayer[],
	hosts: readonly TeachingSessionRecord[],
	config: Pick<ArenaConfig, 'guestIds' | 'excludedIds'>,
): RecallArenaPlayer[] {
	return buildArenaRoster(players, hosts, config.guestIds, config.excludedIds);
}

/**
 * Students the monster may call: the floor, narrowed by the group filter,
 * minus anyone who already answered in this phiên.
 */
export function callablePlayers(
	roster: readonly RecallArenaPlayer[],
	filter: ArenaGroupFilter,
	answered: ReadonlySet<string> = new Set(),
): RecallArenaPlayer[] {
	return roster.filter(
		(player) => matchesGroupFilter(player.group, filter) && !answered.has(player.enrollmentId),
	);
}

/** Search the whole course by name or student code, ignoring accents and case. */
export function matchesPlayerSearch(
	player: Pick<RecallArenaPlayer, 'familyName' | 'givenName' | 'studentCode'>,
	query: string,
) {
	const fold = (value: string) =>
		value
			.normalize('NFD')
			.replace(/\p{Diacritic}/gu, '')
			.replace(/đ/g, 'd')
			.replace(/Đ/g, 'D')
			.toLocaleLowerCase('vi')
			.trim();
	const needle = fold(query);
	if (!needle) return false;
	return (
		fold(`${player.familyName} ${player.givenName}`).includes(needle) ||
		fold(player.studentCode).includes(needle)
	);
}

export function fullName(player: Pick<RecallArenaPlayer, 'familyName' | 'givenName'>) {
	return `${player.familyName} ${player.givenName}`.trim();
}

/** A pasted name is linked only when it identifies one enrollment in the course. */
export function importArenaNames(
	text: string,
	group: ArenaGroup,
	players: readonly RecallArenaPlayer[],
	config: ArenaConfig,
	roster: readonly RecallArenaPlayer[],
) {
	const rosterIds = new Set(roster.map((player) => player.enrollmentId));
	const enrolledByName = new Map<string, RecallArenaPlayer[]>();
	for (const player of players) {
		const key = nameKey(fullName(player).replace(/\s+/g, ' '));
		const matches = enrolledByName.get(key) ?? [];
		matches.push(player);
		enrolledByName.set(key, matches);
	}
	const seen = new Set(config.manualPlayers.map((player) => nameKey(player.name)));
	const guests = new Set(config.guestIds);
	const excluded = new Set(config.excludedIds);
	const manualPlayers = [...config.manualPlayers];
	const remaining: string[] = [];
	let enrolled = 0;
	let guestsAdded = 0;
	let duplicates = 0;
	let ambiguous = 0;
	let tooLong = 0;
	for (const raw of text.split(/[\r\n,;\t|]+/)) {
		const name = raw.trim().replace(/\s+/g, ' ');
		if (!name) continue;
		const key = nameKey(name);
		if (seen.has(key)) {
			duplicates += 1;
			continue;
		}
		seen.add(key);
		const matches = enrolledByName.get(key) ?? [];
		if (matches.length > 1) {
			ambiguous += 1;
			remaining.push(name);
		} else if (matches.length === 1) {
			const id = matches[0]!.enrollmentId;
			if (rosterIds.has(id)) {
				duplicates += 1;
			} else {
				excluded.delete(id);
				guests.add(id);
				enrolled += 1;
			}
		} else if (name.length > 80) {
			tooLong += 1;
			remaining.push(name);
		} else {
			manualPlayers.push(newManualPlayer(name, group));
			guestsAdded += 1;
		}
	}
	return {
		config: { ...config, guestIds: [...guests], excludedIds: [...excluded], manualPlayers },
		enrolled,
		guestsAdded,
		duplicates,
		ambiguous,
		tooLong,
		remaining,
	};
}

type NamedPlayer = Pick<
	RecallArenaPlayer,
	'enrollmentId' | 'familyName' | 'givenName' | 'studentCode'
>;

function nameKey(value: string) {
	return value.normalize('NFC').toLocaleLowerCase('vi');
}

/**
 * The name the class sees: the given name, made longer only where two
 * students would otherwise look the same ("Linh" → "Thùy Linh" → full name →
 * full name plus the end of the student code).
 */
/** "Nguyễn Duy" + "Khánh" becomes "N.D.Khánh": short enough for a floor label. */
function initialledName(player: NamedPlayer) {
	const given = player.givenName.trim() || player.familyName.trim();
	const initials = (player.givenName.trim() ? player.familyName.trim().split(/\s+/) : [])
		.filter(Boolean)
		.map((word) => `${Array.from(word)[0]!.toLocaleUpperCase('vi')}.`)
		.join('');
	return `${initials}${given}`;
}

export function displayNames(players: readonly NamedPlayer[]): Map<string, string> {
	const steps: Array<(player: NamedPlayer) => string> = [
		(player) => player.givenName.trim() || player.familyName.trim(),
		(player) => initialledName(player),
		(player) => `${initialledName(player)} · ${player.studentCode.slice(-3)}`,
	];
	const result = new Map<string, string>();
	let pending = [...players];
	for (const [index, step] of steps.entries()) {
		const counts = new Map<string, number>();
		for (const player of pending) {
			const key = nameKey(step(player));
			counts.set(key, (counts.get(key) ?? 0) + 1);
		}
		const isLast = index === steps.length - 1;
		pending = pending.filter((player) => {
			const label = step(player);
			if (isLast || counts.get(nameKey(label)) === 1) {
				result.set(player.enrollmentId, label);
				return false;
			}
			return true;
		});
		if (pending.length === 0) break;
	}
	return result;
}

/** The ticked classes' codes, for the top bar and the summary title. */
export function arenaClassLabel(data: RecallArenaData, classIds: readonly string[]) {
	return (
		classIds
			.map((id) => data.classes.find((item) => item.id === id)?.classCode)
			.filter(Boolean)
			.join(', ') || 'Chưa chọn lớp'
	);
}

export function sessionLabel(
	session: TeachingSessionRecord,
	tutorials: ReadonlyArray<{ id: string; code: string }>,
) {
	const tutorial = tutorials.find((item) => item.id === session.tutorialClassId);
	const date = session.heldOn ? session.heldOn.split('-').reverse().join('/') : 'chưa có ngày';
	const tutorialPart = tutorials.length > 1 && tutorial ? ` · ${tutorial.code}` : '';
	return `Tuần ${session.weekNumber}${tutorialPart} · ${date}`;
}

export function isCpFinalized(session: TeachingSessionRecord) {
	return Boolean(session.participationTakenAt) && !session.participationOpen;
}

/** Finalized before and opened again: the week's CP counts for nobody until it is finalized. */
export function isCpReopened(session: TeachingSessionRecord) {
	return Boolean(session.participationTakenAt) && session.participationOpen && !session.isCancelled;
}
