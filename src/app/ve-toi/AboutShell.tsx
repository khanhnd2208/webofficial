'use client';

import Link from 'next/link';
import {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useLayoutEffect,
	useState,
	type MouseEvent,
	type ReactNode,
} from 'react';
import { flushSync } from 'react-dom';

import { useMotionTier } from '@/components/motion/MotionProvider';
import {
	atmosphereToggleCopy,
	readInitialClientAtmosphere,
	runAtmosphereViewTransition,
	writeStoredAtmosphere,
	type CoverAtmosphere,
} from '@/components/site/cover/coverAtmosphere';
import { routes } from '@/config/routes';

import styles from './about.module.css';

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface AboutAtmosphereContextValue {
	atmosphere: CoverAtmosphere;
	ready: boolean;
	toggleAtmosphere: (event: MouseEvent<HTMLButtonElement>) => void;
}

const AboutAtmosphereContext = createContext<AboutAtmosphereContextValue | null>(null);

export function useAboutAtmosphere(): AboutAtmosphereContextValue {
	const value = useContext(AboutAtmosphereContext);
	if (!value) {
		throw new Error('useAboutAtmosphere must be used inside AboutShell');
	}
	return value;
}

interface AboutShellProps {
	children: ReactNode;
}

/**
 * Interactive book-chapter shell for `/ve-toi` (Chương 01 · Về tôi):
 * - Shares Dawn/Night atmosphere seamlessly with `/` and the other public pages (0ms pre-paint bootstrap,
 *   zero white flash, same multi-lobe watercolor View Transition bloom).
 * - Renders SSR children immediately with zero hidden opacity so no-JS reading works cleanly.
 * - Closes with the archival book colophon used on the other public pages.
 */
export default function AboutShell({ children }: AboutShellProps) {
	const { reduced } = useMotionTier();
	const [atmosphere, setAtmosphere] = useState<CoverAtmosphere>('dawn');
	const [ready, setReady] = useState(false);

	useIsoLayoutEffect(() => {
		const initial = readInitialClientAtmosphere();
		document.documentElement.dataset.coverAtmosphere = initial;
		setAtmosphere(initial);
		setReady(true);

		return () => {
			delete document.documentElement.dataset.coverAtmosphere;
			document.documentElement.classList.remove('cover-blooming');
		};
	}, []);

	const toggleAtmosphere = useCallback(
		(event: MouseEvent<HTMLButtonElement>) => {
			const root = document.documentElement;
			const current = root.dataset.coverAtmosphere === 'night' ? 'night' : 'dawn';
			const next: CoverAtmosphere = current === 'night' ? 'dawn' : 'night';
			writeStoredAtmosphere(next);

			const btnRect = event.currentTarget.getBoundingClientRect();
			const clientX =
				event.detail > 0 ? Math.round(event.clientX) : Math.round(btnRect.left + btnRect.width / 2);
			const clientY =
				event.detail > 0 ? Math.round(event.clientY) : Math.round(btnRect.top + btnRect.height / 2);

			runAtmosphereViewTransition({
				clientX,
				clientY,
				reduced,
				commit: (usingViewTransition) => {
					const apply = () => {
						root.dataset.coverAtmosphere = next;
						setAtmosphere(next);
					};
					if (usingViewTransition) {
						flushSync(apply);
					} else {
						apply();
					}
				},
			});
		},
		[reduced],
	);

	const toggleCopy = atmosphereToggleCopy(atmosphere);

	return (
		<AboutAtmosphereContext.Provider value={{ atmosphere, ready, toggleAtmosphere }}>
			<main
				className={`personal-book ${styles.page}`}
				data-testid="about-page"
				data-atmosphere={atmosphere}
				data-atmosphere-ready={ready ? 'true' : undefined}
			>
				<div className={styles.sunlightWash} aria-hidden="true" />
				<div className={styles.body}>{children}</div>

				<footer className={styles.colophon}>
					<div className={styles.colophonInner}>
						<div className={styles.colophonLeft}>
							<svg className={styles.chopSeal} viewBox="0 0 24 24" fill="none" aria-hidden="true">
								<rect
									x="2.2"
									y="2.2"
									width="19.6"
									height="19.6"
									rx="3.5"
									stroke="currentColor"
									strokeWidth="1.25"
								/>
								<path
									d="M6.5 16.5 L10.2 10.2 L13 13.8 L15.4 11.2 L18 16.5"
									stroke="currentColor"
									strokeWidth="1.2"
									strokeLinecap="round"
									strokeLinejoin="round"
								/>
								<circle cx="15.8" cy="7.6" r="1.4" fill="currentColor" />
							</svg>
							<span className={styles.colophonNote}>Chưa xong. Và vẫn đang tiếp tục.</span>
							<span className={styles.colophonPageNum} aria-hidden="true">
								tr. 01
							</span>
						</div>

						<div className={styles.colophonRight}>
							<Link href={routes.policyPrivacy} className={styles.colophonLink}>
								Chính sách bảo mật
							</Link>
							<button
								type="button"
								className={styles.atmosphereToggle}
								onClick={toggleAtmosphere}
								aria-pressed={atmosphere === 'night'}
								aria-label={toggleCopy.ariaLabel}
								title={toggleCopy.hint}
								data-testid="about-atmosphere-toggle"
							>
								<span className={styles.atmosphereIcon} aria-hidden="true">
									{atmosphere === 'night' ? '☼' : '☾'}
								</span>
								<span>{toggleCopy.label}</span>
							</button>
						</div>
					</div>
				</footer>
			</main>
		</AboutAtmosphereContext.Provider>
	);
}
