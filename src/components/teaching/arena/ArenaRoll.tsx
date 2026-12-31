'use client';

import { useMemo, useRef, useState } from 'react';

import type { RecallArenaPlayer } from '@/features/teaching/types';

import { ArenaCharacter } from './ArenaCharacter';
import type { ArenaCharacter as Character } from './arenaCharacters';
import { fullName } from './arenaGame';
import { compactNames } from './arenaRoaming';
import styles from './arenaRoll.module.css';

const PAGE_SIZE = 12;

/** Read-only enlargement of the whole floor, including players outside the draw. */
export function ArenaRoll({
	players,
	heroOf,
}: {
	players: RecallArenaPlayer[];
	heroOf: (player: RecallArenaPlayer) => Character;
}) {
	const dialog = useRef<HTMLDialogElement>(null);
	const [page, setPage] = useState<number | null>(null);
	const count = Math.ceil(players.length / PAGE_SIZE);
	const current = Math.min(page ?? 0, count - 1);
	const start = current * PAGE_SIZE;
	const labels = useMemo(() => compactNames(players), [players]);

	function turn(step: number) {
		setPage((current + step + count) % count);
	}

	return (
		<>
			<button
				type="button"
				className={styles.open}
				aria-haspopup="dialog"
				onClick={() => {
					setPage(0);
					dialog.current?.showModal();
				}}
			>
				Phóng tên
			</button>
			<dialog
				ref={dialog}
				className={styles.roll}
				aria-label="Tên người chơi"
				onClose={() => setPage(null)}
				onKeyDown={(event) => {
					event.stopPropagation();
					if (event.key === 'ArrowRight' || event.key === 'PageDown') {
						event.preventDefault();
						turn(1);
					} else if (event.key === 'ArrowLeft' || event.key === 'PageUp') {
						event.preventDefault();
						turn(-1);
					}
				}}
			>
				<header>
					<h2>
						Người chơi{' '}
						<span aria-live="polite">
							{start + 1}–{Math.min(players.length, start + PAGE_SIZE)} / {players.length}
						</span>
					</h2>
					{count > 1 && (
						<>
							<button type="button" onClick={() => turn(-1)}>
								← Nhóm trước
							</button>
							<button type="button" onClick={() => turn(1)}>
								Nhóm sau →
							</button>
						</>
					)}
					<button type="button" onClick={() => dialog.current?.close()}>
						Về sân
					</button>
				</header>
				<ul>
					{page !== null &&
						players.slice(start, start + PAGE_SIZE).map((player) => (
							<li key={player.enrollmentId} title={fullName(player)}>
								<ArenaCharacter character={heroOf(player)} size={88} nameplate={false} />
								<strong>{labels.get(player.enrollmentId)}</strong>
							</li>
						))}
				</ul>
			</dialog>
		</>
	);
}
