'use client';

import type { RecallArenaData } from '@/features/teaching/types';

import type { ArenaConfig } from './arenaGame';
import styles from './arena.module.css';
import setup from './arenaSetup.module.css';

/** Tick one or more lessons; questions are drawn from all of them together. */
export function ArenaSetupLessons({
	data,
	config,
	onChange,
}: {
	data: RecallArenaData;
	config: ArenaConfig;
	onChange: (next: ArenaConfig) => void;
}) {
	const chosen = new Set(config.deckIds);
	const cardTotal = data.decks
		.filter((deck) => chosen.has(deck.deckId))
		.reduce((sum, deck) => sum + deck.cardCount, 0);
	const everything = chosen.size === data.decks.length;

	function setDecks(next: Set<string>) {
		// Keep course order so the choice reads the same every time.
		onChange({
			...config,
			deckIds: data.decks.map((deck) => deck.deckId).filter((id) => next.has(id)),
		});
	}

	function toggle(deckId: string) {
		const next = new Set(chosen);
		if (next.has(deckId)) next.delete(deckId);
		else next.add(deckId);
		setDecks(next);
	}

	return (
		<section className={setup.section} aria-labelledby="arena-setup-lessons">
			<div className={setup.sectionHead}>
				<h3 id="arena-setup-lessons" className={setup.sectionTitle}>
					Bài học để hỏi
				</h3>
				{data.decks.length ? (
					<button
						type="button"
						className={setup.quietButton}
						onClick={() =>
							setDecks(everything ? new Set() : new Set(data.decks.map((deck) => deck.deckId)))
						}
					>
						{everything ? 'Bỏ chọn tất cả' : 'Chọn tất cả'}
					</button>
				) : null}
			</div>
			{data.decks.length === 0 ? (
				<p className={styles.setupHint}>
					Môn này chưa có bộ thẻ Active Recall nào có câu hỏi. Bạn vẫn chơi được bằng câu hỏi của
					mình.
				</p>
			) : (
				<>
					<p className={styles.setupHint}>
						{chosen.size
							? `Hỏi trộn ${chosen.size} bài · ${cardTotal} câu`
							: 'Chưa chọn bài: bạn tự đặt câu hỏi cho từng lượt.'}
					</p>
					<div className={setup.lessonList}>
						{data.decks.map((deck) => (
							<label
								key={deck.deckId}
								className={setup.lesson}
								data-checked={chosen.has(deck.deckId) || undefined}
							>
								<input
									type="checkbox"
									checked={chosen.has(deck.deckId)}
									onChange={() => toggle(deck.deckId)}
								/>
								<span className={setup.lessonText}>
									{deck.lessonLabel && deck.lessonLabel !== deck.title ? (
										<span className={setup.lessonLabel}>{deck.lessonLabel}</span>
									) : null}
									<span>{deck.title}</span>
								</span>
								{deck.status === 'DRAFT' ? <span className={setup.draft}>Bản nháp</span> : null}
								<span className={setup.lessonCount}>{deck.cardCount} câu</span>
							</label>
						))}
					</div>
				</>
			)}
		</section>
	);
}
