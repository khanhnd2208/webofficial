'use client';

import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';

import { useMotionTier } from '@/components/motion';

import type { RecallArenaPlayer } from '@/features/teaching/types';

import { suckStyle, type ArenaSuck } from './ArenaEffects';
import { CAPTURE_MS, type CaptureFrame } from './arenaCapture';
import { ArenaCharacter } from './ArenaCharacter';
import type { ArenaCharacter as Character } from './arenaCharacters';
import {
	compactNames,
	floorLayout,
	nextRoamingSpot,
	startingSpots,
	type RoamingSpot,
} from './arenaRoaming';
import { STRIKE_HERO_SCALE } from './arenaStrikes';
import styles from './arena.module.css';

/**
 * How large heroes and names are drawn. Both follow the floor, so a projector
 * shows names the back row can read and a small class does not look lost; a
 * crowded floor shrinks them before neighbours start to overlap.
 */
export function floorSizes(
	count: number,
	cols: number,
	rows: number,
	floor: { width: number; height: number },
) {
	const fullSize = count <= 24 ? 96 : count <= 40 ? 86 : 72;
	if (!floor.width) return { size: fullSize, nameSize: 16 };
	const cell = floor.width / cols;
	const row = floor.height ? floor.height / rows : Infinity;
	return {
		size: Math.max(
			10,
			Math.floor(Math.min(fullSize, cell * 0.72, row * 0.56, row - (row < 40 ? 17 : 23))),
		),
		nameSize: Math.round(
			Math.max(12, Math.min(21, Math.max(cell * 0.095, Math.min(16, row * 0.18, cell * 0.13)))),
		),
	};
}

export interface ArenaAttackCue {
	enrollmentId: string;
	sequence: number;
	/** The boss is to the hero's left. */
	facingLeft: boolean;
}

/**
 * The crowd: students roam between points across the whole floor, with room
 * around other students' paths so their names remain readable.
 */
export function ArenaFloor({
	players,
	highlightId,
	caughtId,
	hunting,
	camera,
	results,
	names,
	suck,
	attackCue,
	heroOf,
}: {
	players: RecallArenaPlayer[];
	highlightId: string | null;
	caughtId: string | null;
	hunting: boolean;
	camera?: CaptureFrame | null;
	/** How each student who already answered in this phiên did; they are not called again. */
	results: ReadonlyMap<string, 'pass' | 'fail'>;
	/** Label per enrollment, already made unique for this room. */
	names: ReadonlyMap<string, string>;
	/** The grab in progress, if any: reach, hold, landing. */
	suck: ArenaSuck | null;
	attackCue: ArenaAttackCue | null;
	/** Today's hero for a student. */
	heroOf: (player: RecallArenaPlayer) => Character;
}) {
	const { reduced: reducedMotion } = useMotionTier();
	const floorRef = useRef<HTMLDivElement>(null);
	const [floorBox, setFloorBox] = useState({ width: 0, height: 0 });
	const count = players.length;
	const { cols, rows } = floorLayout(count, floorBox.width, floorBox.height);
	const initial = useMemo(() => startingSpots(players, { cols, rows }), [players, cols, rows]);
	const cell = floorBox.width / cols;
	const row = floorBox.height / rows;
	const packed = Boolean(cell && (cell < 100 || row < 76 || count >= 48));
	const labels = useMemo(
		() => (packed && (cell < 116 || count >= 48) ? compactNames(players) : names),
		[cell, count, names, packed, players],
	);
	const layoutKey = cols + ':' + rows + ':' + packed;
	const [lastLayout, setLastLayout] = useState(layoutKey);
	const [wander, setWander] = useState(initial);
	if (lastLayout !== layoutKey) {
		setLastLayout(layoutKey);
		setWander(initial);
	}
	const rosterMatches =
		wander.size === count && players.every((player) => wander.has(player.enrollmentId));
	const spots = rosterMatches && !packed && lastLayout === layoutKey ? wander : initial;
	const paused = hunting || Boolean(caughtId) || Boolean(suck) || Boolean(attackCue);
	const { size, nameSize } = floorSizes(count, cols, rows, floorBox);
	// A name is wider than its hero: neighbours keep clear of the label, not just the sprite.
	const footprint = Math.max(size, Math.round(nameSize * 5.5));

	useLayoutEffect(() => {
		const floor = floorRef.current;
		if (!floor || typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(([entry]) => {
			if (entry)
				setFloorBox({
					width: Math.round(entry.contentRect.width),
					height: Math.round(entry.contentRect.height),
				});
		});
		observer.observe(floor);
		return () => observer.disconnect();
	}, []);

	// Capture the visible position before a grab or strike. The next render starts
	// from that point instead of snapping to the end of a walking transition.
	useLayoutEffect(() => {
		if ((!paused && !reducedMotion) || !floorRef.current) return;
		const floor = floorRef.current.getBoundingClientRect();
		if (!floor.width || !floor.height) return;
		setWander((previous) => {
			const frozen = new Map(previous);
			floorRef.current?.querySelectorAll<HTMLElement>('[data-player-id]').forEach((element) => {
				const id = element.dataset.playerId;
				const spot = id ? frozen.get(id) : undefined;
				if (!id || !spot) return;
				const rect = element.getBoundingClientRect();
				const point = {
					x: ((rect.left + rect.width / 2 - floor.left) / floor.width) * 100,
					y: ((rect.top + rect.height / 2 - floor.top) / floor.height) * 100,
				};
				frozen.set(id, {
					...spot,
					...point,
					from: point,
					walking: false,
					travelMs: 0,
					nextAt: performance.now() + 900,
				});
			});
			return frozen;
		});
	}, [paused, reducedMotion]);

	useEffect(() => {
		if (packed || reducedMotion || paused || count === 0) return;
		const timer = window.setInterval(() => {
			const floor = floorRef.current?.getBoundingClientRect();
			if (!floor?.width || !floor.height) return;
			const now = performance.now();
			setWander((previous) => {
				const source =
					previous.size === count && players.every((player) => previous.has(player.enrollmentId))
						? previous
						: initial;
				const next = new Map(source);
				let changed = false;
				for (const player of players) {
					const spot = next.get(player.enrollmentId);
					if (!spot || now < spot.nextAt) continue;
					next.set(
						player.enrollmentId,
						nextRoamingSpot(spot, next.values(), floor.width, floor.height, footprint, now),
					);
					changed = true;
				}
				return changed ? next : previous;
			});
		}, 450);
		return () => window.clearInterval(timer);
	}, [players, initial, count, footprint, reducedMotion, paused, packed]);

	const characters = useMemo(
		() => new Map(players.map((player) => [player.enrollmentId, heroOf(player)])),
		[players, heroOf],
	);

	return (
		<div
			className={styles.floor}
			data-compact={packed || undefined}
			data-tight={(packed && (cell < 58 || row < 40)) || undefined}
			data-hunting={hunting || undefined}
			data-striking={(attackCue && !reducedMotion) || undefined}
			style={
				{
					'--strike-hero-scale': STRIKE_HERO_SCALE,
					'--name-size': `${nameSize}px`,
				} as CSSProperties
			}
		>
			<div
				ref={floorRef}
				className={styles.crowd}
				data-arena-crowd
				style={{
					transform: camera
						? `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.scale})`
						: undefined,
					transitionDuration: `${camera ? CAPTURE_MS.camera : CAPTURE_MS.reset - 60}ms`,
				}}
			>
				{players.map((player, index) => {
					const spot: RoamingSpot =
						spots.get(player.enrollmentId) ?? initial.get(player.enrollmentId)!;
					const highlighted = highlightId === player.enrollmentId;
					const caught = caughtId === player.enrollmentId;
					const attacking = attackCue?.enrollmentId === player.enrollmentId;
					const result = results.get(player.enrollmentId);
					return (
						<div
							key={player.enrollmentId}
							className={styles.player}
							data-highlight={highlighted || undefined}
							data-caught={caught || undefined}
							data-called={result}
							data-attacking={(attacking && !reducedMotion) || undefined}
							data-player-id={player.enrollmentId}
							data-walking={(spot.walking && !paused && !reducedMotion) || undefined}
							data-suck={suck?.id === player.enrollmentId ? suck.stage : undefined}
							data-testid="arena-player"
							style={
								{
									width: `${packed ? Math.max(1, cell - 2) : Math.max(size + 72, Math.round(nameSize * 9))}px`,
									gridTemplateColumns: 'minmax(0,1fr)',
									left: `${spot.x}%`,
									top: `${spot.y}%`,
									'--travel-ms': `${spot.travelMs}ms`,
									animationDelay: `${(index % 7) * -0.23}s`,
									...suckStyle(suck, player.enrollmentId),
								} as CSSProperties
							}
						>
							<span
								className={styles.playerFigure}
								style={
									{
										'--hero-accent': characters.get(player.enrollmentId)!.accent,
										'--hero-size': `${size}px`,
									} as CSSProperties
								}
							>
								{result ? (
									<span
										className={styles.playerDone}
										data-result={result}
										title={result === 'pass' ? 'Đã vượt qua' : 'Đã trả lời'}
									>
										✓
									</span>
								) : null}
								<ArenaCharacter
									character={characters.get(player.enrollmentId)!}
									size={size}
									walking={spot.walking && !paused && !reducedMotion}
									attacking={attacking && !reducedMotion}
									nameplate={false}
									facingLeft={attacking ? attackCue.facingLeft : spot.facingLeft}
								/>
							</span>
							<span
								className={styles.playerName}
								title={names.get(player.enrollmentId) ?? player.givenName}
							>
								{labels.get(player.enrollmentId) ?? player.givenName}
								{result ? (
									<span className={styles.srOnly}>
										{result === 'pass' ? ', đã vượt qua' : ', đã trả lời'}
									</span>
								) : null}
							</span>
						</div>
					);
				})}
			</div>
		</div>
	);
}
