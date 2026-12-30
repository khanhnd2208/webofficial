import styles from './recallTrail.module.css';

/** Small two-ink illustration for a single short prompt. */
export function RecallBookplate() {
	return (
		<svg
			className={styles.bookplate}
			aria-hidden="true"
			viewBox="0 0 180 86"
			fill="none"
			stroke="currentColor"
			strokeWidth="1.65"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			<path opacity=".45" d="M5 71h32M20 75h56m42-1h50m-27-4h35M32 80h22m42 0h33" />
			<path
				fill="currentColor"
				d="M21 63L43 27Q71 25 90 39Q112 24 137 28L160 64L157 69Q117 65 98 73Q89 80 82 73Q60 66 24 68Z"
			/>
			<g fill="var(--rc-surface)">
				<path d="M26 62L44 26Q71 25 90 39Q110 26 136 27L155 62Q113 60 90 72Q65 61 26 62Z" />
				<path d="M30 59L45 21Q72 18 90 37Q107 18 136 21L151 59Q117 54 90 70Q66 56 30 59Z" />
				<path d="M36 54L49 17Q71 15 90 37L90 69Q68 50 36 54ZM90 37Q101 24 130 14L142 54Q116 52 90 69Z" />
			</g>
			<path
				strokeWidth="1"
				d="M53 26Q72 28 82 39M51 31Q71 33 82 44M49 36Q60 37 66 40M47 41Q68 42 81 53M45 46Q58 47 68 52M96 41Q107 32 123 28M96 46Q110 36 125 33M96 51Q113 42 127 39M96 56Q108 51 115 49"
			/>
			<path stroke="var(--rc-accent)" fill="var(--rc-accent)" d="M65 56L56 73L63 71L68 77L74 60Z" />
			<g stroke="var(--rc-accent)">
				<path
					d="M107 55Q137 12 164 5Q156 17 147 20L153 19Q143 30 136 31L141 32Q129 42 116 44M116 44Q115 18 151 8Q164 5 167 2"
					fill="var(--rc-surface)"
				/>
				<path d="M108 55Q130 25 157 10M122 37l4-11m3 4l10-4m-1-6l2-5" />
			</g>
		</svg>
	);
}
