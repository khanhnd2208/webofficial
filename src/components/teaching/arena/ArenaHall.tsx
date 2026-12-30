import { useId } from 'react';
import styles from './arenaHall.module.css';

/** A vaulted observatory behind the boss. No layout or pointer targets inside the scene. */
export function ArenaHall({ hp }: { hp: number }) {
	const id = useId();
	return (
		<div
			className={styles.hall}
			data-light={hp <= 3 ? 'ember' : hp <= 6 ? 'dusk' : 'night'}
			aria-hidden="true"
		>
			<svg viewBox="0 0 1440 320" preserveAspectRatio="xMidYMax slice" fill="none">
				<defs>
					<linearGradient id={id + 'sky'} x2="0" y2="1">
						<stop stopColor="currentColor" stopOpacity=".05" />
						<stop offset="1" stopColor="currentColor" stopOpacity=".7" />
					</linearGradient>
					<pattern id={id + 'wall'} width="180" height="320" patternUnits="userSpaceOnUse">
						<path
							d="M22 310V134Q22 64 90 16Q158 64 158 134V310Z"
							fill={`url(#${id}sky)`}
							stroke="currentColor"
							strokeOpacity=".5"
							strokeWidth="3"
						/>
						<path
							d="M30 300V134Q30 68 90 27Q150 68 150 134V300M90 28V300M30 131H150M30 130L90 64L150 130L90 195Z"
							stroke="currentColor"
							opacity=".45"
							strokeWidth="2"
						/>
						<path
							d="M90 76L96 116L114 130L96 138L90 177L84 138L66 130L84 116Z"
							fill="currentColor"
							opacity=".7"
						/>
						<path
							d="M0 310V194H33V211H60V173L77 141L94 173V239H120V217H180V310Z"
							fill="var(--hall-skyline)"
						/>
						<path
							d="M71 181v11m10-11v11m-10 8v11m10-11v11M39 222v7m10-7v7m87-2v8m11-8v8"
							stroke="var(--hall-lantern)"
							opacity=".65"
							strokeWidth="4"
						/>
						<path d="M0 253H180V320H0Z" fill="var(--hall-parapet)" />
						<path
							d="M0 255H180M0 264H180M14 0V253M166 0V253"
							stroke="currentColor"
							opacity=".35"
							strokeWidth="2"
						/>
					</pattern>
				</defs>
				<rect width="1440" height="320" fill={`url(#${id}wall)`} />
				{[1, -1].map((side) => (
					<g key={side} transform={`translate(720 0) scale(${side} 1)`}>
						<path
							d="M265 0H365V182L315 235L265 182Z"
							fill="var(--hall-banner)"
							stroke="var(--hall-trim)"
							strokeWidth="3"
						/>
						<path
							d="M273 0V178L315 222L357 178V0M315 57L345 113L315 169L285 113Z"
							stroke="var(--hall-thread)"
							strokeWidth="2"
						/>
						<path
							d="M315 78L322 106L338 113L322 120L315 148L308 120L292 113L308 106Z"
							fill="var(--hall-star)"
						/>
					</g>
				))}
			</svg>
			<div className={styles.dais} />
		</div>
	);
}
