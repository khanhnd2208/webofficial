'use client';

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react';

import styles from './creatorSurvey.module.css';

const STORAGE_KEY = 'case-study-creator-survey-v1';
const CLOSE_AFTER_MS = 2200;
const EDGE_GAP = 12;
const DODGE_DEBOUNCE_MS = 180;
const TEASES = [
	'Ơ kìa, hụt rồi!',
	'Nút này hơi nhát…',
	'Thử lại xem nào 😄',
	'Chạy đâu cho thoát!',
	'Hay là chọn nút kia?',
];

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

function hasAnswered() {
	try {
		return window.localStorage.getItem(STORAGE_KEY) === '1';
	} catch {
		return true;
	}
}

function markAnswered() {
	try {
		window.localStorage.setItem(STORAGE_KEY, '1');
	} catch {
		// Storage blocked: the survey simply shows again next time.
	}
	listeners.forEach((listener) => listener());
}

type Spot = { left: number; top: number };

/** A random spot inside the viewport that keeps clear of the `avoid` box. */
function pickSpot(size: DOMRect, avoid: DOMRect | null, from: Spot | null): Spot {
	const maxLeft = Math.max(EDGE_GAP, window.innerWidth - size.width - EDGE_GAP);
	const maxTop = Math.max(EDGE_GAP, window.innerHeight - size.height - EDGE_GAP);
	let best: Spot = { left: EDGE_GAP, top: EDGE_GAP };
	let bestScore = -1;
	for (let attempt = 0; attempt < 24; attempt += 1) {
		const spot = {
			left: EDGE_GAP + Math.random() * (maxLeft - EDGE_GAP),
			top: EDGE_GAP + Math.random() * (maxTop - EDGE_GAP),
		};
		const overlaps =
			avoid &&
			spot.left < avoid.right + EDGE_GAP &&
			spot.left + size.width > avoid.left - EDGE_GAP &&
			spot.top < avoid.bottom + EDGE_GAP &&
			spot.top + size.height > avoid.top - EDGE_GAP;
		if (overlaps) continue;
		const jump = from ? Math.hypot(spot.left - from.left, spot.top - from.top) : 1;
		if (jump > bestScore) {
			best = spot;
			bestScore = jump;
		}
	}
	return best;
}

/**
 * A playful one-time survey on the first Case Study visit in this browser.
 * "Không tuyệt vời" runs away from the pointer or finger, so the only way in
 * is "Tuyệt vời".
 */
export function CreatorSurvey() {
	const answered = useSyncExternalStore(subscribe, hasAnswered, () => true);
	const [thanked, setThanked] = useState(false);
	const [spot, setSpot] = useState<Spot | null>(null);
	const [dodges, setDodges] = useState(0);
	const yesRef = useRef<HTMLButtonElement>(null);
	const noRef = useRef<HTMLButtonElement>(null);
	const lastDodge = useRef(-Infinity);

	useEffect(() => {
		if (answered) return;
		const previous = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		yesRef.current?.focus();
		return () => {
			document.body.style.overflow = previous;
		};
	}, [answered]);

	useEffect(() => {
		if (!thanked) return;
		const timer = window.setTimeout(markAnswered, CLOSE_AFTER_MS);
		return () => window.clearTimeout(timer);
	}, [thanked]);

	if (answered) return null;

	function dodge() {
		const button = noRef.current;
		if (!button) return;
		// One tap fires enter, down and click together: count it as one jump.
		const now = performance.now();
		if (now - lastDodge.current < DODGE_DEBOUNCE_MS) return;
		lastDodge.current = now;
		const avoid = yesRef.current?.getBoundingClientRect() ?? null;
		setSpot((from) => pickSpot(button.getBoundingClientRect(), avoid, from));
		setDodges((count) => count + 1);
	}

	return (
		<div className={styles.backdrop}>
			<div
				className={styles.card}
				role="dialog"
				aria-modal="true"
				aria-labelledby="creator-survey-title"
				data-thanked={thanked || undefined}
			>
				{thanked ? (
					<div className={styles.thanks} role="status">
						<span className={styles.confetti} aria-hidden="true">
							{Array.from({ length: 14 }, (_, index) => (
								<span key={index} style={{ '--i': index } as CSSProperties} />
							))}
						</span>
						<span className={styles.emoji} aria-hidden="true">
							🌟
						</span>
						<p id="creator-survey-title" className={styles.thanksText}>
							Bạn cũng là người tuyệt vời và chăm học!
						</p>
						<button type="button" className={styles.enter} onClick={markAnswered}>
							Vào luyện tập
						</button>
					</div>
				) : (
					<>
						<span className={styles.emoji} aria-hidden="true">
							🤔
						</span>
						<h2 id="creator-survey-title" className={styles.question}>
							Người tạo ra phần luyện tập này là người thế nào?
						</h2>
						<div className={styles.choices}>
							<button
								ref={yesRef}
								type="button"
								className={styles.yes}
								onClick={() => setThanked(true)}
							>
								Tuyệt vời
							</button>
							<button
								ref={noRef}
								type="button"
								className={styles.no}
								data-running={spot ? 'true' : undefined}
								style={spot ? { left: spot.left, top: spot.top } : undefined}
								onPointerEnter={dodge}
								onPointerDown={(event) => {
									event.preventDefault();
									dodge();
								}}
								onClick={(event) => {
									event.preventDefault();
									dodge();
								}}
								onFocus={() => {
									if (spot) dodge();
								}}
							>
								Không tuyệt vời
							</button>
						</div>
						<p className={styles.tease} aria-live="polite">
							{dodges > 0 ? TEASES[(dodges - 1) % TEASES.length] : ' '}
						</p>
					</>
				)}
			</div>
		</div>
	);
}
