'use client';

import { useCallback, useEffect, useRef, type RefObject } from 'react';

import { lookToward, type useArenaFx } from './ArenaEffects';
import type { MonsterMood } from './arenaBosses';
import { CAPTURE_MS, captureRoute, captureTimeline, type CaptureFrame } from './arenaCapture';
import { playArenaSound } from './arenaSound';

/**
 * The boss looks around the room and grabs the drawn student. The draw is
 * made before this starts, so skipping the show changes nothing but time.
 */
export function useArenaHunt({
	fx,
	monsterRef,
	setCamera,
	setLook,
	setMood,
}: {
	fx: Pick<ReturnType<typeof useArenaFx>, 'worldRef' | 'grab' | 'hold' | 'shake' | 'flash'>;
	monsterRef: RefObject<HTMLDivElement | null>;
	setCamera: (frame: CaptureFrame | null) => void;
	setLook: (look: { x: number; y: number }) => void;
	setMood: (mood: MonsterMood) => void;
}) {
	const { worldRef, grab, hold, shake, flash } = fx;
	const timers = useRef<number[]>([]);
	const finish = useRef<(() => void) | null>(null);

	const clear = useCallback(() => {
		timers.current.forEach((timer) => window.clearTimeout(timer));
		timers.current = [];
	}, []);
	useEffect(() => clear, [clear]);

	const play = useCallback(
		(picked: string, onCaught: () => void) => {
			const at = (ms: number, run: () => void) => {
				timers.current.push(window.setTimeout(run, ms));
			};
			const open = () => {
				finish.current = null;
				onCaught();
			};
			finish.current = open;
			// Let the floor freeze its walking positions before measuring any shots.
			at(60, () => {
				const frames = captureRoute(worldRef.current, picked);
				let elapsed = 0;
				frames.forEach((frame, index) => {
					const focus = () => {
						setCamera(frame);
						setLook(lookToward(monsterRef.current, frame.lookId));
						playArenaSound('hunt', index);
					};
					if (elapsed) at(elapsed, focus);
					else focus();
					elapsed += elapsed ? CAPTURE_MS.pan : CAPTURE_MS.entry;
				});
				const timeline = captureTimeline(frames.length);
				at(timeline.scanEnd, () => {
					setLook(lookToward(monsterRef.current, picked));
					setMood('inhale');
					playArenaSound('target');
				});
				at(timeline.reach, () => {
					grab(picked, monsterRef.current, frames.at(-1)?.scale ?? 1);
					playArenaSound('suck');
				});
				at(timeline.contact, () => {
					setMood('chomp');
					shake('hard');
					flash('white');
					playArenaSound('chomp');
				});
				at(timeline.retreat, () => {
					hold();
					setCamera(null);
				});
				at(timeline.open, open);
			});
		},
		[worldRef, monsterRef, setCamera, setLook, setMood, grab, hold, shake, flash],
	);

	/** Go straight to the caught student. */
	const skip = useCallback(() => {
		const open = finish.current;
		if (!open) return;
		clear();
		// Mid-grab the student stays in the boss's mouth, as after a full hunt.
		hold();
		setCamera(null);
		open();
	}, [clear, hold, setCamera]);

	return { play, skip };
}
