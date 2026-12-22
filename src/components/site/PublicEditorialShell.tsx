'use client';

import Link from 'next/link';
import {
	useCallback,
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

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

interface PublicEditorialShellProps {
	children: ReactNode;
	/** Optional page number in the archival colophon, e.g. 'tr. 02'. */
	pageNumber?: string;
	/** Render the root as <main> (default) or <div> when a child owns <main>. */
	as?: 'main' | 'div';
	/** The page's own site header, which lies on the desk above the sheet. */
	header?: ReactNode;
	/** A wider sheet, for tables. */
	wide?: boolean;
	/** Show the archival book colophon footer with the Dawn/Night toggle. */
	showColophon?: boolean;
	/** Test id on the outer container. */
	testId?: string;
	/** Optional extra classes on the outer container. */
	className?: string;
}

/**
 * A page of Học tập outside the open notebook (/khoa-hoc?xem=tat-ca, /khoa-hoc/[slug], /lop,
 * /lop/[slug]): a sheet of the book on the oak desk, with the page foot printed on it.
 *
 * Holds the Dawn/Night choice, and clears `html[data-cover-atmosphere]` on unmount so teacher,
 * admin, studio, and My Class surfaces stay on their own light palettes.
 */
export default function PublicEditorialShell({
	children,
	pageNumber,
	as = 'main',
	header,
	wide = false,
	showColophon = true,
	testId,
	className = '',
}: PublicEditorialShellProps) {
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
	const Root = as;

	return (
		<Root
			className={`editorial-surface book-desk ${className}`.trim()}
			data-editorial-surface="true"
			data-testid={testId}
			data-atmosphere={atmosphere}
			data-atmosphere-ready={ready ? 'true' : undefined}
		>
			{header}
			<div className={`book-sheet ${wide ? 'book-sheet--wide' : ''}`.trim()}>
				{children}
				{showColophon ? (
					<footer className="editorial-colophon">
						<div className="editorial-colophon__inner">
							<div className="editorial-colophon__left">
								<svg
									className="editorial-colophon__seal"
									viewBox="0 0 24 24"
									fill="none"
									aria-hidden="true"
								>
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
								<span className="editorial-colophon__note">Chưa xong. Và vẫn đang tiếp tục.</span>
								{pageNumber ? (
									<span className="editorial-colophon__page" aria-hidden="true">
										{pageNumber}
									</span>
								) : null}
							</div>

							<div className="editorial-colophon__right">
								<Link href={routes.policyPrivacy} className="editorial-colophon__link">
									Chính sách bảo mật
								</Link>
								<button
									type="button"
									className="editorial-colophon__toggle"
									onClick={toggleAtmosphere}
									aria-pressed={atmosphere === 'night'}
									aria-label={toggleCopy.ariaLabel}
									title={toggleCopy.hint}
									data-testid="editorial-atmosphere-toggle"
								>
									<span className="editorial-colophon__toggle-icon" aria-hidden="true">
										{atmosphere === 'night' ? '☼' : '☾'}
									</span>
									<span>{toggleCopy.label}</span>
								</button>
							</div>
						</div>
					</footer>
				) : null}
				<span className="book-ribbon" aria-hidden="true" />
			</div>
			<div className="book-window" aria-hidden="true" />
		</Root>
	);
}
