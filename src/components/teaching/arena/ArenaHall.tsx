import { useId } from 'react';
import styles from './arenaHall.module.css';

/** A distant campus. The roofline scales with the horizon, the gatehouses keep their proportions. */
function Skyline() {
	const id = useId();
	return (
		<svg className={styles.skyline} viewBox="0 0 1440 270" preserveAspectRatio="none" fill="none">
			<defs>
				<pattern id={id} width="31" height="26" patternUnits="userSpaceOnUse">
					<path d="M5 5v9m6-9v9m13 1v5" stroke="var(--lamp)" strokeWidth="3.5" />
				</pattern>
				<g id={id + 'spire'}>
					<path d="M0 14L-4 50L-22 90H-17V163H17V90H22L4 50Z" fill="currentColor" />
					<path d="M-21 90H20M-16 118H16" stroke="var(--stone)" strokeWidth="3" />
					<path d="M0 14V0l20 4-20 4Z" fill="var(--flag)" />
					<path d="M-10 102v8m10-10v10m10-8v8" stroke="var(--lamp)" strokeWidth="4" />
				</g>
			</defs>
			<g fill="var(--haze)" opacity=".45">
				<path d="M-20 100L127 93Q148 79 170 87Q203 50 260 83Q314 74 342 94L470 100ZM780 129L936 117Q955 90 994 99Q1043 41 1105 78Q1150 60 1189 100L1360 115Z" />
				<path d="M10 127L344 115L502 117L319 124ZM1170 80L1440 43V71Z" />
			</g>
			<path
				d="M0 50L150 131L240 83L418 174L531 113L712 178L832 91L893 122L940 107L1041 164L1266 57L1440 110V265H0Z"
				fill="var(--ridge)"
				opacity=".56"
			/>
			<path
				d="M0 111L98 70L270 167L330 142L488 185L650 124L802 183L912 140L1020 181L1168 146L1260 160L1440 52V270H0Z"
				fill="var(--ridge)"
				opacity=".8"
			/>
			<g color="var(--distant)">
				<path
					d="M0 245V153H184L216 129L249 153H303V173L333 143L371 182H447L469 152L521 195H890L930 161H988L1058 124L1137 165H1189L1219 145H1440V246Z"
					fill="currentColor"
				/>
				{[
					[188, 64, 0.92],
					[306, 95, 0.75],
					[405, 68, 0.95],
					[457, 141, 0.44],
					[957, 95, 0.8],
					[1032, 38, 1.16],
					[1079, 72, 1],
					[1246, 48, 0.9],
				].map(([x, y, k]) => (
					<use key={x} href={'#' + id + 'spire'} transform={`translate(${x} ${y}) scale(${k})`} />
				))}
				<path
					d="M130 170h121v60H130ZM360 190h88v45h-88ZM986 170h159v58H986ZM1190 162h126v55h-126Z"
					fill={'url(#' + id + ')'}
					opacity=".76"
				/>
			</g>
			<path
				d="M0 218Q178 153 294 199T570 222H845Q1023 225 1148 196T1440 170V270H0Z"
				fill="var(--near)"
			/>
			<path d="M0 229H1440V270H0Z" fill="var(--wall)" />
			<path d="M0 229H1440M0 238H1440" stroke="var(--stone)" strokeWidth="3" />
			<path d="M0 252H1440" stroke="var(--near)" strokeWidth="24" strokeDasharray="7 43" />
		</svg>
	);
}

function Gate({ right }: { right: boolean }) {
	return (
		<svg
			className={styles.gate}
			data-right={right || undefined}
			viewBox="0 0 340 285"
			fill="none"
			preserveAspectRatio="xMinYMax meet"
		>
			<path d="M0 0H340Q112 10 92 172V285H0Z" fill="var(--wall)" />
			<path
				d="M250 0Q113 22 89 141M160 0L60 100M84 65L75 27L39 66V160"
				stroke="var(--stone)"
				strokeWidth="4"
			/>
			<path
				d="M121 0H196V133L158 172L121 133Z"
				fill="var(--flag)"
				stroke="var(--gold)"
				strokeWidth="2"
			/>
			<path
				d="M127 0V130L158 161L190 130V0M131 46H185M131 120H185"
				stroke="var(--gold)"
				strokeWidth="1.5"
			/>
			<path
				d="M158 83Q148 75 137 77V103Q147 102 158 110Q169 102 180 103V77Q169 75 158 83ZM158 53L161 62L171 66L161 69L158 78L155 69L145 66L155 62Z"
				fill="var(--gold)"
			/>
			<path
				d="M158 85V108M141 83l12 4m-12 3l12 4m23-11l-12 4m12 3l-12 4"
				stroke="var(--flag)"
				strokeWidth="2"
			/>
			<path d="M19 2H78V270H19Z" fill="var(--near)" stroke="var(--stone)" strokeWidth="4" />
			<path d="M32 12H60V245H32Z" fill="var(--wall)" />
			<path
				d="M0 60H101L88 88H7ZM2 222H89L108 285H0ZM18 240H100"
				fill="var(--wall)"
				stroke="var(--stone)"
				strokeWidth="4"
			/>
			<path
				d="M48 75V114M29 152V199L48 213L67 199V152L48 130Z"
				stroke="var(--gold)"
				strokeWidth="3"
			/>
			<g className={styles.lantern}>
				<path d="M48 141L35 156L38 195L48 203L58 195L61 156Z" fill="var(--lamp)" />
				<path d="M48 149V201M34 163H63M34 188H63" stroke="var(--gold)" strokeWidth="2" />
			</g>
		</svg>
	);
}
export function ArenaHall({ hp, preview = false }: { hp: number; preview?: boolean }) {
	return (
		<span
			className={styles.hall}
			data-light={hp <= 3 ? 'ember' : hp <= 6 ? 'dusk' : 'night'}
			data-preview={preview || undefined}
			aria-hidden="true"
		>
			<span className={styles.moon} />
			<Skyline />
			{!preview && (
				<>
					<Gate right={false} />
					<Gate right />
					<span className={styles.dais} />
				</>
			)}
		</span>
	);
}
