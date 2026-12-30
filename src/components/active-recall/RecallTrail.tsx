import styles from './recallTrail.module.css';

type Marks = { known: ReadonlySet<string>; again: ReadonlySet<string> };

/** The trail always represents the entire deck, even on a short review run. */
export function RecallTrail({ ids, known, again }: Marks & { ids: string[] }) {
	const label = `Cả bộ: ${known.size} đã nhớ, ${again.size} cần ôn, ${ids.length - known.size - again.size} chưa chấm`;
	return (
		<div role="img" aria-label={label} title={label} className={styles.trail}>
			{ids.length <= 48
				? ids.map((id) => (
						<span
							key={id}
							data-mark={known.has(id) ? 'known' : again.has(id) ? 'again' : 'blank'}
						/>
					))
				: (
						[
							['known', known.size],
							['again', again.size],
							['blank', ids.length - known.size - again.size],
						] as const
					).map(([mark, count]) =>
						count > 0 ? <span key={mark} data-mark={mark} style={{ flexGrow: count }} /> : null,
					)}
		</div>
	);
}
