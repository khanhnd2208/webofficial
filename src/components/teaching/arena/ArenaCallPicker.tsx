'use client';

import { useState } from 'react';

import type { RecallArenaPlayer } from '@/features/teaching/types';

import { fullName, isManualPlayer, matchesPlayerSearch } from './arenaGame';
import styles from './arenaCaught.module.css';

/**
 * Pick one student by name instead of leaving it to the boss. The list shows
 * at once, so it works without typing; Enter takes the only match.
 */
export function ArenaCallPicker({
	label,
	candidates,
	side = 'right',
	onPick,
	onClose,
}: {
	label: string;
	/** Students who can still be called. */
	candidates: RecallArenaPlayer[];
	/** The edge of the button the list lines up with. */
	side?: 'left' | 'right';
	onPick: (enrollmentId: string) => void;
	onClose: () => void;
}) {
	const [query, setQuery] = useState('');
	const matches = query.trim()
		? candidates.filter((player) => matchesPlayerSearch(player, query))
		: candidates;
	return (
		<div
			className={side === 'left' ? `${styles.choose} ${styles.fromLeft}` : styles.choose}
			onKeyDown={(event) => {
				if (event.key !== 'Escape') return;
				event.stopPropagation();
				onClose();
			}}
		>
			<label htmlFor="arena-choose-player">{label}</label>
			<input
				id="arena-choose-player"
				type="search"
				autoFocus
				autoComplete="off"
				value={query}
				onChange={(event) => setQuery(event.target.value)}
				onKeyDown={(event) => {
					if (event.key === 'Enter' && matches.length === 1) {
						event.preventDefault();
						onPick(matches[0]!.enrollmentId);
					}
				}}
				placeholder="Nhập tên hoặc mã sinh viên"
			/>
			<div className={styles.chooseResults}>
				{matches.length ? (
					matches.map((candidate) => (
						<button
							type="button"
							key={candidate.enrollmentId}
							onClick={() => onPick(candidate.enrollmentId)}
						>
							<span>{fullName(candidate)}</span>
							{isManualPlayer(candidate.enrollmentId) ? null : (
								<span className={styles.chooseCode}>{candidate.studentCode}</span>
							)}
						</button>
					))
				) : (
					<p>Không có bạn nào khớp, hoặc bạn đó đã trả lời rồi.</p>
				)}
			</div>
		</div>
	);
}
