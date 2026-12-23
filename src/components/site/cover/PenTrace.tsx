import type { CSSProperties } from 'react';

/**
 * Centre lines under the existing ink masks, in hundredths of an em. Each group
 * is a sweep of the pen. Lift it to add a Vietnamese accent or cross a stem.
 * The mask supplies the actual contours so the still print and the WebGL copy agree.
 */
const traces = {
	unfinished: [
		'M56 53 C15 15 -9 147 72 101',
		'M84 47 L89 102 Q108 63 116 107',
		'M131 71 Q139 143 164 72 M162 78 Q179 87 176 65',
		'M190 68 Q224 64 195 91 C176 114 208 125 215 81 L225 109',
		'M270 70 L311 108 M308 69 L269 110',
		'M343 75 C323 65 320 108 342 108 C358 108 360 79 338 74',
		'M372 80 L377 113 Q397 52 405 116',
		'M440 74 C420 55 404 133 440 87 Q458 166 429 133',
		'M465 108 l3 1',
	],
	perhaps: [
		'M14 66 L39 109 L62 38 M99 85 Q75 76 77 105 Q82 128 99 80 L106 115',
		'M79 55 L100 69',
		'M171 81 C157 49 130 123 177 106 M201 74 C182 70 183 110 203 105 C220 105 218 75 198 73',
		'M205 50 L189 69',
		'M260 38 L267 110 M285 92 C352 73 285 49 285 90 Q286 125 319 99',
		'M281 54 C292 37 304 62 315 46 M343 106 L332 132',
		'M405 78 Q378 60 384 111 Q399 118 406 51 L411 110 M380 63 L422 60',
		'M450 78 C431 73 434 110 451 109 C468 109 470 78 448 76',
		'M457 51 L439 71',
		'M509 70 L514 112 Q536 54 541 112 Q565 52 573 108',
		'M600 78 C577 73 587 113 600 110 C619 111 620 73 598 78 M606 80 Q622 90 623 67',
		'M614 47 L595 67 M640 81 L643 112 M644 68 l1 1',
		'M687 39 L694 111 M734 79 Q710 78 711 103 Q718 132 735 75 L743 114',
		'M713 50 L737 67',
		'M811 74 C785 43 773 137 805 99 L815 42 L820 112 M783 55 L831 53',
		'M843 78 L846 113 M848 68 l1 1 M865 88 C933 70 870 48 866 87 Q866 118 901 103',
		'M865 57 L880 43 L895 57 M879 29 L899 43',
		'M912 72 Q916 132 939 77 L945 108',
		'M988 51 L994 108 Q1009 58 1020 107',
		'M1032 68 Q1073 61 1042 93 Q1033 116 1052 107 L1061 77 L1073 108',
		'M1086 60 Q1103 96 1121 69 L1109 144 M1136 105 l2 1',
	],
	here: [
		'M33 41 Q20 117 60 107 M9 66 L55 63',
		'M84 68 C62 64 70 111 87 105 C108 102 102 67 82 67',
		'M73 59 L86 46 L99 58 M115 83 L119 112 M119 69 l1 1',
		'M188 72 C163 52 148 137 185 95 L194 44 L197 110 M162 56 L211 53',
		'M240 77 Q217 72 220 102 Q228 121 243 69 L252 108',
		'M218 59 L231 46 L249 59',
		'M259 67 Q281 101 290 65 L291 140',
	],
};
const widths = { unfinished: 483.5, perhaps: 1152.3, here: 311.1 };

export default function PenTrace({ ink }: { ink: string }) {
	if (ink !== 'unfinished' && ink !== 'perhaps' && ink !== 'here') return null;
	const paths = traces[ink];
	return (
		<svg
			viewBox={`0 0 ${widths[ink]} 154`}
			className="notebook-trace"
			fill="none"
			stroke="currentColor"
			strokeWidth="23"
			strokeLinecap="round"
			strokeLinejoin="round"
		>
			{paths.map((d, index) => (
				<path
					key={d}
					d={d}
					pathLength="1"
					style={{ '--beat': index, '--beats': paths.length } as CSSProperties}
				/>
			))}
		</svg>
	);
}
