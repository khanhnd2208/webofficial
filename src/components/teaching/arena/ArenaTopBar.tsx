'use client';

import Link from 'next/link';
import {
	useEffect,
	useState,
	useSyncExternalStore,
	type CSSProperties,
	type RefObject,
} from 'react';

import { McIcon } from '@/components/workspace/ui';

import { ARENA_MAX_HP } from './arenaGame';
import { isArenaMuted, setArenaMuted, subscribeArenaMuted } from './arenaSound';
import styles from './arena.module.css';

/** Title, the boss health bar and the lecturer's controls. */
export function ArenaTopBar({
	classLabel,
	classHref,
	hp,
	round,
	bossName,
	low,
	hpRef,
	settingsDisabled,
	onSettings,
	onHelp,
	calledCount,
	calledTotal,
	historyOpen,
	onToggleHistory,
	allAnswered,
	onEnd,
	onExit,
}: {
	classLabel: string;
	classHref: string;
	hp: number;
	round: number;
	bossName: string;
	/** Few hit points left: the bar pulses. */
	low: boolean;
	hpRef: RefObject<HTMLDivElement | null>;
	settingsDisabled: boolean;
	onSettings: () => void;
	onHelp: () => void;
	calledCount: number;
	/** Students who have answered plus those the call rule can still reach. */
	calledTotal: number;
	historyOpen: boolean;
	onToggleHistory: () => void;
	/** Everyone the call rule allows has answered: the end button lights up. */
	allAnswered: boolean;
	onEnd: () => void;
	/** Leave the game: shows the summary first when anyone has answered. */
	onExit?: () => void;
}) {
	const [fullscreen, setFullscreen] = useState(false);
	const muted = useSyncExternalStore(subscribeArenaMuted, isArenaMuted, () => false);
	const hpPercent = (hp / ARENA_MAX_HP) * 100;

	useEffect(() => {
		const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
		document.addEventListener('fullscreenchange', onChange);
		return () => document.removeEventListener('fullscreenchange', onChange);
	}, []);

	function toggleFullscreen() {
		if (document.fullscreenElement) void document.exitFullscreen?.();
		else void document.documentElement.requestFullscreen?.().catch(() => undefined);
	}

	return (
		<header className={styles.topBar}>
			<div className={styles.titleBlock}>
				<h1 className={styles.title}>Kiểm tra bài cũ</h1>
				<p className={styles.eyebrow}>{classLabel}</p>
			</div>
			<div
				ref={hpRef}
				className={styles.hp}
				data-low={low || undefined}
				aria-label={`Máu quái vật ${hp}/${ARENA_MAX_HP}`}
			>
				<span className={styles.hpLabel}>
					Boss {round} · {bossName}
				</span>
				<span className={styles.hpValue}>
					{hp}/{ARENA_MAX_HP}
				</span>
				<span className={styles.hpTrack}>
					<span className={styles.hpGhost} style={{ width: `${hpPercent}%` }} />
					<span
						className={styles.hpFill}
						style={
							{
								width: `${hpPercent}%`,
								'--hp-share': Math.max(hp / ARENA_MAX_HP, 0.01),
							} as CSSProperties
						}
					/>
					<span className={styles.hpPips} />
				</span>
			</div>
			<nav className={styles.toolbar} aria-label="Điều khiển">
				<button
					type="button"
					className={styles.chipButton}
					aria-pressed={historyOpen}
					onClick={onToggleHistory}
					title="Xem ai đã được gọi"
				>
					Đã gọi {calledCount}/{calledTotal}
				</button>
				<button
					type="button"
					className={styles.chipButton}
					data-ready={allAnswered || undefined}
					onClick={onEnd}
					disabled={settingsDisabled}
					title="Xem tổng kết phiên. Kết thúc phiên ở trong đó."
				>
					Tổng kết
				</button>
				<button
					type="button"
					className={styles.chipButton}
					onClick={onSettings}
					disabled={settingsDisabled}
					title="Lớp, người chơi, luật gọi và bài học"
				>
					Cài đặt
				</button>
				<span className={styles.toolbarRule} aria-hidden="true" />
				<button
					type="button"
					className={styles.iconButton}
					onClick={() => setArenaMuted(!muted)}
					aria-pressed={!muted}
					aria-label={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
					title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
				>
					<McIcon name={muted ? 'volume_off' : 'volume_up'} size={20} />
				</button>
				<button
					type="button"
					className={`${styles.iconButton} ${styles.fullscreenButton}`}
					onClick={toggleFullscreen}
					aria-label={fullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
					title={fullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
				>
					<McIcon name={fullscreen ? 'fullscreen_exit' : 'fullscreen'} size={20} />
				</button>
				<button
					type="button"
					className={`${styles.iconButton} ${styles.helpButton}`}
					onClick={onHelp}
					aria-label="Cách chơi"
					title="Cách chơi và phím tắt (?)"
				>
					<McIcon name="help" size={20} />
				</button>
				{onExit ? (
					<button
						type="button"
						className={styles.iconButton}
						onClick={onExit}
						disabled={settingsDisabled}
						aria-label="Thoát khỏi trận"
						title="Thoát (xem tổng kết trước)"
					>
						<McIcon name="close" size={20} />
					</button>
				) : (
					<Link
						href={classHref}
						className={styles.iconButton}
						aria-label="Về trang lớp"
						title="Về trang lớp"
					>
						<McIcon name="close" size={20} />
					</Link>
				)}
			</nav>
		</header>
	);
}
