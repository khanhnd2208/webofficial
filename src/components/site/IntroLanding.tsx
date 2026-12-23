'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { useCallback, useEffect, useRef, useState } from 'react';

import QuickContactPanel from '@/components/contact/QuickContactPanel';
import {
	contactContextFromSearchParams,
	type ContactContextInput,
} from '@/components/contact/ContactContext';
import { useMotionTier } from '@/components/motion/MotionProvider';
import { PRIMARY_NAV_LINKS } from '@/config/navigation';
import { routes } from '@/config/routes';
import { SITE_NAME } from '@/config/site';
import { introPage } from '@/content/publicMarketing';
import type { InquiryType } from '@/features/inquiries/constants';
import type { LearnerShelf } from '@/types/learnerShelf';

import AboutSpread from './cover/AboutSpread';
import LearningSpread, { type OpenCourse } from './cover/LearningSpread';
import { useLearnerShelf } from './cover/learnerShelf';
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
 * - It has one light, morning sun through a window; the Dawn/Night choice of the other pages does
 *   not reach it.
 * - Signed in, the Học tập spread is the learner's own: their courses with progress.
 */
export default function IntroLanding({
	courses = [],
	shelf: shelfOnPage = null,
}: {
	courses?: readonly OpenCourse[];
	/** The learner's courses, when the server already knows who is reading. */
	shelf?: LearnerShelf | null;
}) {
	const { reduced, allowsAmbient } = useMotionTier();
	const address = chapterAt(usePathname() ?? '/');
	const sceneRef = useRef<HTMLElement>(null);
	const lightRef = useRef<HTMLDivElement>(null);
	const [ready, setReady] = useState(false);
	const [message, setMessage] = useState<{ open: boolean; context?: ContactContextInput }>({
		open: false,
	});
	const session = useSession().status;
	// The session is only confirmed in the browser; until then the server's word stands.
	const signedIn = session === 'authenticated' || (session === 'loading' && shelfOnPage !== null);
	const shelf = useLearnerShelf(signedIn, shelfOnPage);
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

	// Drawn on the server at one spread; the others join once the browser can turn to them.
	useEffect(() => {
		// eslint-disable-next-line react-hooks/set-state-in-effect -- only true in the browser
		setReady(true);
	}, []);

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
				data-ready={ready ? 'true' : undefined}
				data-chapter={chapter}
			>
				<main ref={sceneRef} className="notebook-scene" onPointerDown={onGrab}>
					<div className="notebook-desk" aria-hidden="true" />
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
										{introPage.example.after.replace('trở thành', 'trở\u00a0thành')}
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
										sizes="(max-width: 639px) 69vw, (max-width: 1000px) 405px, (orientation: portrait) 405px, 42vw"
										preload
									/>
									<Link
										href={routes.contact}
										onClick={followInNotebook}
										className="notebook-here"
										aria-label={introPage.figureHint}
										data-testid="cover-caption"
									>
										<Handwriting text={introPage.hereNote} ink="here" />
									</Link>
									<span className="notebook-ink notebook-ink-arrow" aria-hidden="true" />
									{/* "tôi đây": the figure leads to Về tôi, like the first line of the contents. */}
									<Link
										className="notebook-figure"
										href={routes.contact}
										onClick={followInNotebook}
										title={introPage.figureHint}
										tabIndex={-1}
										aria-hidden="true"
										data-testid="cover-figure"
									/>
								</>
							}
						/>
					) : null}
					{inBook('about') ? (
						<AboutSpread state={spread('about')} turnLeaf={turnLeaf} onMessage={writeMessage} />
					) : null}
					{inBook('learning') ? (
						<LearningSpread
							state={spread('learning')}
							turnLeaf={turnLeaf}
							courses={courses}
							shelf={shelf}
						/>
					) : null}
					{!reduced && position > 0 ? (
						<div
							className="notebook-grip notebook-grip-left"
							aria-hidden="true"
							data-testid="cover-page-edge-left"
						/>
					) : null}
					{!reduced && (position < CHAPTERS.length - 1 || place.leaf === 0) ? (
						<div
							className="notebook-grip notebook-grip-right"
							data-last={position === CHAPTERS.length - 1 ? '' : undefined}
							aria-hidden="true"
							data-testid="cover-page-edge"
						/>
					) : null}
					<div className="notebook-curl notebook-curl-left" aria-hidden="true" />
					<div className="notebook-curl notebook-curl-right" aria-hidden="true" />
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
