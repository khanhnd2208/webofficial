'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import QuickContactPanel from '@/components/contact/QuickContactPanel';
import {
	contactContextFromSearchParams,
	type ContactContextInput,
} from '@/components/contact/ContactContext';
import { useMotionTier } from '@/components/motion/MotionProvider';
import { PRIMARY_NAV_LINKS } from '@/config/navigation';
import { SITE_NAME } from '@/config/site';
import { introPage } from '@/content/publicMarketing';
import type { InquiryType } from '@/features/inquiries/constants';

import AboutSpread from './cover/AboutSpread';
import {
	atmosphereToggleCopy,
	readInitialClientAtmosphere,
	writeStoredAtmosphere,
	type CoverAtmosphere,
} from './cover/coverAtmosphere';
import LearningSpread, { type OpenCourse } from './cover/LearningSpread';
import {
	CHAPTERS,
	chapterAt,
	followInNotebook,
	pageNumber,
	type Chapter,
} from './cover/notebookAddress';
import { Handwriting, Spread, type SpreadState } from './cover/Spread';
import { useNotebook } from './cover/useNotebook';
import { useWindowWeather } from './cover/useWindowWeather';
import './cover/notebook.css';

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

/** Browser-tab titles, the same as each address's own metadata. */
const TITLES: Record<Chapter, string> = {
	cover: `${SITE_NAME} — ${introPage.headline}`,
	about: `Về tôi | ${SITE_NAME}`,
	learning: `Học tập | ${SITE_NAME}`,
};

/**
 * The public site: an open notebook on a desk, with the shared SiteHeader above it. `/`, `/ve-toi`
 * and `/khoa-hoc` are three places in the same book.
 * - The server HTML holds the spread at the address, complete and visible; without JavaScript the
 *   links to the others load them. In the browser the paper turns to them instead (`useNotebook`).
 * - The pre-paint script sets `html[data-cover-atmosphere]`, and every light in `notebook.css`
 *   follows it: window sun by day, a desk lamp at night.
 */
export default function IntroLanding({ courses = [] }: { courses?: readonly OpenCourse[] }) {
	const { reduced, allowsAmbient } = useMotionTier();
	const address = chapterAt(usePathname() ?? '/');
	const sceneRef = useRef<HTMLElement>(null);
	const lightRef = useRef<HTMLDivElement>(null);
	const [atmosphere, setAtmosphere] = useState<CoverAtmosphere>('dawn');
	const [ready, setReady] = useState(false);
	const [message, setMessage] = useState<{ open: boolean; context?: ContactContextInput }>({
		open: false,
	});
	const { place, read, turnLeaf, onGrab } = useNotebook(sceneRef, address, ready && !reduced);
	useWindowWeather(lightRef, allowsAmbient);

	const writeMessage = useCallback((topic?: InquiryType) => {
		const context = contactContextFromSearchParams(new URLSearchParams(window.location.search));
		setMessage({ open: true, context: topic ? { ...context, inquiryType: topic } : context });
	}, []);
	const closeMessage = useCallback(() => setMessage((now) => ({ ...now, open: false })), []);

	// Links shared before the notebook had this page pointed at its form, some with a topic.
	useEffect(() => {
		const { hash, pathname, search } = window.location;
		if (chapterAt(pathname) !== 'about') return;
		// eslint-disable-next-line react-hooks/set-state-in-effect -- the address is only known here
		if (hash === '#contact-form' || new URLSearchParams(search).has('type')) writeMessage();
	}, [writeMessage]);

	// Turning a page changes the address without a page load, so the title is set here. Also on
	// arrival: coming Back to a turned page, Next.js restores the title the book was opened with.
	const { chapter } = place;
	useEffect(() => {
		document.title = TITLES[chapter];
	}, [chapter]);

	useIsoLayoutEffect(() => {
		const initial = readInitialClientAtmosphere();
		document.documentElement.dataset.coverAtmosphere = initial;
		setAtmosphere(initial);
		setReady(true);
		return () => {
			delete document.documentElement.dataset.coverAtmosphere;
		};
	}, []);

	const toggleAtmosphere = useCallback(() => {
		const root = document.documentElement;
		const next: CoverAtmosphere = root.dataset.coverAtmosphere === 'night' ? 'dawn' : 'night';
		writeStoredAtmosphere(next);
		root.dataset.coverAtmosphere = next;
		setAtmosphere(next);
	}, []);

	const toggleCopy = atmosphereToggleCopy(atmosphere);
	const [firstWord, ...otherWords] = introPage.headline.split(' ');
	const spread = (id: Chapter): SpreadState => ({
		open: id === chapter,
		leaf: place.leaf,
		ink: read.includes(id) ? 'dry' : id === chapter ? 'writing' : 'blank',
	});
	const inBook = (id: Chapter) => ready || id === chapter;
	const position = CHAPTERS.indexOf(chapter);

	return (
		<>
			<div
				className="notebook"
				data-testid="intro-home"
				data-atmosphere={atmosphere}
				data-atmosphere-ready={ready ? 'true' : undefined}
				data-chapter={chapter}
			>
				<main ref={sceneRef} className="notebook-scene">
					<div className="notebook-desk notebook-paper-day" aria-hidden="true" />
					<div className="notebook-desk notebook-paper-night" aria-hidden="true" />
					{inBook('cover') ? (
						<Spread
							chapter="cover"
							state={spread('cover')}
							left={
								<>
									<p className="notebook-byline">
										<span>Nguyễn Duy Khánh</span> · <span>{introPage.role}</span>
									</p>
									<h1 className="notebook-title" data-title="0" tabIndex={-1}>
										{firstWord} <em>{otherWords.join(' ')}</em>
									</h1>
									<p className="notebook-pos">{introPage.partOfSpeech}</p>
									<p className="notebook-example">
										{introPage.example.before}
										<span className="notebook-marked">{introPage.example.marked}</span>
										{introPage.example.after}
									</p>
									<div className="notebook-note">
										<Handwriting text={introPage.lines[0]} ink="unfinished" />
										<Handwriting text={introPage.lines[1]} ink="perhaps" />
									</div>
									<nav className="notebook-contents" aria-label="Mục lục">
										{PRIMARY_NAV_LINKS.map((door, index) => (
											<Link
												key={door.id}
												className="notebook-door"
												href={door.href}
												data-testid={`cover-door-${door.id}`}
												onClick={followInNotebook}
											>
												<span className="notebook-door-label">{door.label}</span>
												<span className="notebook-door-leader" aria-hidden="true" />
												<span className="notebook-door-number" aria-hidden="true">
													{pageNumber(CHAPTERS[index + 1], 0)}
												</span>
												<span className="notebook-door-hint">{introPage.doorHints[door.id]}</span>
											</Link>
										))}
									</nav>
								</>
							}
							right={
								<>
									<Image
										className="notebook-drawing"
										src="/brand/notebook/drawing.webp"
										alt={introPage.drawingAlt}
										width={1800}
										height={2250}
										sizes="(max-width: 639px) 69vw, (max-width: 1000px) 405px, 42vw"
										priority
									/>
									<Handwriting text={introPage.hereNote} ink="here" className="notebook-here" />
									<span className="notebook-ink notebook-ink-arrow" aria-hidden="true" />
									<button
										type="button"
										className="notebook-sun"
										onClick={toggleAtmosphere}
										tabIndex={-1}
										aria-label={toggleCopy.ariaLabel}
										title={toggleCopy.hint}
									/>
									<button
										type="button"
										className="notebook-toggle"
										onClick={toggleAtmosphere}
										aria-label={toggleCopy.ariaLabel}
										title={toggleCopy.hint}
										data-testid="cover-atmosphere-toggle"
									>
										{toggleCopy.label}
									</button>
								</>
							}
						/>
					) : null}
					{inBook('about') ? (
						<AboutSpread state={spread('about')} turnLeaf={turnLeaf} onMessage={writeMessage} />
					) : null}
					{inBook('learning') ? (
						<LearningSpread state={spread('learning')} turnLeaf={turnLeaf} courses={courses} />
					) : null}
					{!reduced && position > 0 ? (
						<div
							className="notebook-grip notebook-grip-left"
							onPointerDown={(event) => void onGrab(event, -1)}
							aria-hidden="true"
							data-testid="cover-page-edge-left"
						/>
					) : null}
					{!reduced && position < CHAPTERS.length - 1 ? (
						<div
							className="notebook-grip notebook-grip-right"
							onPointerDown={(event) => void onGrab(event, 1)}
							aria-hidden="true"
							data-testid="cover-page-edge"
						/>
					) : null}
					<div className="notebook-pencil" aria-hidden="true" />
					<div ref={lightRef} className="notebook-light" aria-hidden="true">
						<div className="notebook-beam">
							<div className="notebook-bars" />
							<div className="notebook-panes">
								<div className="notebook-leaves" />
							</div>
						</div>
					</div>
					<div className="notebook-leaf" aria-hidden="true" />
					<div className="notebook-cloud" aria-hidden="true" />
				</main>
			</div>
			<QuickContactPanel
				open={message.open}
				onClose={closeMessage}
				contactContext={message.context}
			/>
		</>
	);
}
