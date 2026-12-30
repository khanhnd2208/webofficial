'use client';

import Link from 'next/link';
import { useState } from 'react';

import { McIcon, type McIconName } from '@/components/workspace/ui';
import type {
	RecallArenaData,
	RecallArenaPlayer,
	TeachingSessionRecord,
} from '@/features/teaching/types';

import { ArenaHall } from './ArenaHall';
import hall from './arenaHall.module.css';
import { ArenaMonster } from './ArenaFigures';
import { ArenaSetupCast } from './ArenaSetupCast';
import { ArenaSetupClasses } from './ArenaSetupClasses';
import { ArenaSetupLessons } from './ArenaSetupLessons';
import { ArenaSetupPlayers } from './ArenaSetupPlayers';
import { ArenaSetupRules } from './ArenaSetupRules';
import { ARENA_BOSSES, arenaBossFor } from './arenaBosses';
import { ARENA_CHARACTERS, arenaCast } from './arenaCharacters';
import { callablePlayers, type ArenaConfig } from './arenaGame';
import styles from './arena.module.css';
import setup from './arenaSetup.module.css';
import { useArenaDialogFocus } from './useArenaDialogFocus';

export type ArenaSetupTab = 'match' | 'players' | 'heroes' | 'boss';

const TABS: Array<{ id: ArenaSetupTab; label: string; icon: McIconName }> = [
	{ id: 'match', label: 'Trận đấu', icon: 'bolt' },
	{ id: 'players', label: 'Người chơi', icon: 'groups' },
	{ id: 'heroes', label: 'Nhân vật', icon: 'person' },
	{ id: 'boss', label: 'Boss', icon: 'shield' },
];

/**
 * Lecturer-only settings. The first tab holds everything a lesson needs (the
 * classes in the room, who is called, which lessons are asked) on one screen
 * with sensible defaults, so the usual start is a glance and "Vào trận". The
 * other tabs are optional. The footer always says what the game will do and
 * what is missing. Group names appear only here, never on the game screen.
 */
export function ArenaSetup({
	data,
	config,
	sessions,
	hosts,
	roster,
	answered,
	started,
	openPhien = null,
	endedPhien = null,
	onReviewPhien,
	openingCpId,
	refreshing,
	onChange,
	onOpenCp,
	onFinalizeCp,
	onRefresh,
	onHelp,
	onDone,
	onClose,
	exitHref,
}: {
	data: RecallArenaData;
	config: ArenaConfig;
	/** Every live session of every class, kept up to date when CP is opened. */
	sessions: TeachingSessionRecord[];
	hosts: TeachingSessionRecord[];
	roster: RecallArenaPlayer[];
	/** Students who already answered in this phiên; they are not called again. */
	answered: ReadonlySet<string>;
	/** True once the lecturer entered the game; the main button then just closes. */
	started: boolean;
	/** A phiên left open earlier (it has turns), in words; null for a fresh start. */
	openPhien?: string | null;
	/** Shown once right after the lecturer ended a phiên. */
	endedPhien?: string | null;
	/** Shows the open phiên's summary, where it can be ended. */
	onReviewPhien?: () => void;
	openingCpId: string | null;
	/** Attendance is being read again from the server. */
	refreshing: boolean;
	onChange: (next: ArenaConfig) => void;
	onOpenCp: (sessionId: string) => void;
	onFinalizeCp: (sessionId: string) => void;
	onRefresh: () => void;
	onHelp: () => void;
	onDone: () => void;
	onClose?: () => void;
	/** Where "Thoát" goes before the game has started. */
	exitHref: string;
}) {
	const [tab, setTab] = useState<ArenaSetupTab>('match');
	// Escape stays with RecallArena, which only closes setup once a game has started.
	const dialogRef = useArenaDialogFocus();
	const inGroup = callablePlayers(roster, config.filter);
	const callable = callablePlayers(roster, config.filter, answered);
	/** Why "Vào trận" is off, or null when someone can still be called. */
	const blocked =
		started || callable.length > 0
			? null
			: !config.classIds.length && !roster.length
				? 'Chọn lớp đang ngồi trong phòng để bắt đầu.'
				: inGroup.length
					? 'Mọi bạn trong nhóm đang gọi đã trả lời. Đổi luật gọi hoặc kết thúc phiên.'
					: 'Chưa có ai để gọi. Thêm người chơi hoặc đổi luật gọi.';
	const cardTotal = data.decks
		.filter((deck) => config.deckIds.includes(deck.deckId))
		.reduce((sum, deck) => sum + deck.cardCount, 0);
	const lockedWeeks = [
		...new Set(hosts.filter((item) => !item.participationOpen).map((item) => item.weekNumber)),
	];
	const boss = arenaBossFor(1, config.bossId);
	const notes: Record<ArenaSetupTab, string> = {
		match: '',
		players: String(roster.length),
		heroes: `${arenaCast(config.heroIds).length}/${ARENA_CHARACTERS.length}`,
		boss: ARENA_BOSSES.some((item) => item.id === config.bossId) ? boss.name : 'Lần lượt',
	};

	return (
		<div className={styles.setupBackdrop} onClick={onClose}>
			<section
				ref={dialogRef}
				tabIndex={-1}
				className={`${styles.setup} ${setup.panel}`}
				role="dialog"
				aria-modal="true"
				aria-labelledby="arena-setup-title"
				onClick={(event) => event.stopPropagation()}
			>
				<header className={setup.head}>
					<span className={setup.headBoss} aria-hidden="true">
						<ArenaMonster mood="idle" size={64} boss={boss} decorative />
					</span>
					<div className={setup.title}>
						{/* Focus lands on the title: opening the setup must not aim Enter at "Thoát". */}
						<h2 id="arena-setup-title" tabIndex={-1} data-dialog-initial-focus>
							Thiết lập kiểm tra bài cũ
						</h2>
						<span className={styles.setupHint}>
							{data.course.courseCode} · {data.course.courseName}
						</span>
					</div>
					<button type="button" className={setup.helpButton} onClick={onHelp} title="Cách chơi (?)">
						<McIcon name="help" size={18} />
						<span>Cách chơi</span>
					</button>
					{onClose ? (
						<button
							type="button"
							className={styles.iconButton}
							onClick={onClose}
							aria-label="Đóng thiết lập"
							title="Đóng (Esc)"
						>
							<McIcon name="close" size={20} />
						</button>
					) : (
						<Link
							href={exitHref}
							className={styles.iconButton}
							aria-label="Thoát về trang lớp"
							title="Thoát về trang lớp"
						>
							<McIcon name="close" size={20} />
						</Link>
					)}
				</header>

				<div className={setup.tabs} role="tablist" aria-label="Thiết lập">
					{TABS.map((item) => (
						<button
							key={item.id}
							type="button"
							role="tab"
							id={`arena-setup-tab-${item.id}`}
							aria-selected={item.id === tab}
							aria-controls="arena-setup-panel"
							onClick={() => setTab(item.id)}
						>
							<McIcon name={item.icon} size={18} />
							<span>{item.label}</span>
							{notes[item.id] ? <span className={setup.tabNote}>{notes[item.id]}</span> : null}
						</button>
					))}
				</div>

				<div
					key={tab}
					id="arena-setup-panel"
					role="tabpanel"
					aria-labelledby={`arena-setup-tab-${tab}`}
					className={setup.body}
				>
					{tab === 'match' ? (
						<>
							{openPhien && !started ? (
								<p className={setup.phienBanner} role="status">
									<McIcon name="flag" size={18} />
									<span>
										<strong>Đang mở: {openPhien}.</strong> Bấm “Tiếp tục phiên” để chơi tiếp, hoặc
										kết thúc phiên cũ để bắt đầu lại từ đầu.{' '}
										{onReviewPhien ? (
											<button type="button" className={styles.linkButton} onClick={onReviewPhien}>
												Xem tổng kết và kết thúc phiên
											</button>
										) : null}
									</span>
								</p>
							) : endedPhien && !started ? (
								<p className={setup.phienBanner} data-tone="ended" role="status">
									<McIcon name="check_circle" size={18} />
									<span>
										<strong>{endedPhien}</strong> Bấm “Vào trận” để mở phiên mới, hoặc{' '}
										<Link href={exitHref} className={styles.linkButton}>
											về trang lớp
										</Link>
										.
									</span>
								</p>
							) : null}
							<div className={setup.match}>
								<div className={setup.column}>
									<ArenaSetupClasses
										data={data}
										config={config}
										sessions={sessions}
										openingCpId={openingCpId}
										refreshing={refreshing}
										onChange={onChange}
										onOpenCp={onOpenCp}
										onFinalizeCp={onFinalizeCp}
										onRefresh={onRefresh}
									/>
									<ArenaSetupRules
										config={config}
										roster={roster}
										answered={answered}
										onChange={onChange}
									/>
								</div>
								<div className={setup.column}>
									<ArenaSetupLessons data={data} config={config} onChange={onChange} />
									{!started && (
										<button
											type="button"
											className={hall.preview}
											onClick={() => {
												setTab('boss');
												document.getElementById('arena-setup-tab-boss')?.focus();
											}}
										>
											<ArenaHall hp={10} preview />
											<span>
												<small>Đối thủ mở màn</small>
												<strong>{boss.name}</strong>
												<small>Chọn Boss khác →</small>
											</span>
											<ArenaMonster mood="idle" size={100} boss={boss} decorative />
										</button>
									)}
								</div>
							</div>
						</>
					) : null}
					{tab === 'players' ? (
						<ArenaSetupPlayers
							data={data}
							config={config}
							sessions={sessions}
							hosts={hosts}
							roster={roster}
							openingCpId={openingCpId}
							onChange={onChange}
							onOpenCp={onOpenCp}
							onFinalizeCp={onFinalizeCp}
						/>
					) : null}
					{tab === 'heroes' || tab === 'boss' ? (
						<ArenaSetupCast view={tab} config={config} onChange={onChange} />
					) : null}
				</div>

				<footer className={setup.foot}>
					<div className={setup.ready} role="status" data-tone={blocked ? 'bad' : 'ok'}>
						{blocked ? (
							<span className={setup.readyLine}>
								<McIcon name="warning" size={18} />
								{blocked}
							</span>
						) : (
							<>
								<span className={setup.readyLine}>
									<McIcon name="check_circle" size={18} />
									{callable.length} bạn có thể được gọi ·{' '}
									{cardTotal ? `${cardTotal} câu hỏi` : 'câu hỏi của bạn'}
								</span>
								{lockedWeeks.length ? (
									<span className={setup.readyNote}>
										CP tuần {lockedWeeks.join(', ')} chưa mở, nên chưa cộng được điểm.
									</span>
								) : null}
							</>
						)}
					</div>
					<button
						type="button"
						className={styles.startButton}
						disabled={Boolean(blocked)}
						title={blocked ?? undefined}
						onClick={onDone}
					>
						{started ? 'Xong' : openPhien ? 'Tiếp tục phiên' : 'Vào trận'}
					</button>
				</footer>
			</section>
		</div>
	);
}
