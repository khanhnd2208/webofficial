'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react';

import { useMotionTier } from '@/components/motion/MotionProvider';
import { PRIMARY_NAV_LINKS, type PrimaryNavItem } from '@/config/navigation';
import { introPage } from '@/content/publicMarketing';

import {
	atmosphereToggleCopy,
	readInitialClientAtmosphere,
	writeStoredAtmosphere,
	type CoverAtmosphere,
} from './cover/coverAtmosphere';
import CoverChapter from './cover/CoverChapter';
import { useNotebookPage } from './cover/useNotebookPage';
import { useWindowWeather } from './cover/useWindowWeather';
import './cover/notebook.css';

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

const isPlainClick = (event: MouseEvent) =>
	event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/** A line in Khánh's hand: real text for readers and search, drawn ink for the eye. */
function Handwriting({ text, ink, className }: { text: string; ink: string; className: string }) {
	return (
		<p className={`notebook-hand ${className}`}>
			<span className="sr-only">{text}</span>
			<span className={`notebook-ink notebook-ink-${ink}`} aria-hidden="true" />
		</p>
	);
}

/**
 * The cover at `/`: an open notebook on a desk, with the shared SiteHeader above it.
 * - The server HTML is complete and visible; both doors are plain links without JavaScript.
 * - The pre-paint script sets `html[data-cover-atmosphere]`, and every light in `notebook.css`
 *   follows it: window sun by day, a desk lamp at night.
 * - Opening a door turns the page, then navigates. Reduced motion navigates at once.
 */
export default function IntroLanding() {
	const { reduced, allowsAmbient } = useMotionTier();
	const router = useRouter();
	const sceneRef = useRef<HTMLElement>(null);
	const lightRef = useRef<HTMLDivElement>(null);
	const [atmosphere, setAtmosphere] = useState<CoverAtmosphere>('dawn');
	const [ready, setReady] = useState(false);
	const openChapter = useCallback(
		(id: PrimaryNavItem['id']) => {
			const door = PRIMARY_NAV_LINKS.find((link) => link.id === id);
			if (door) router.push(door.href);
		},
		[router],
	);
	const { chapter, turnTo, onGrab } = useNotebookPage(sceneRef, ready && !reduced, openChapter);
	useWindowWeather(lightRef, allowsAmbient);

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

	const openDoor = (event: MouseEvent<HTMLAnchorElement>, door: PrimaryNavItem) => {
		if (reduced || !isPlainClick(event)) return;
		event.preventDefault();
		void turnTo(door.id);
	};

	const toggleCopy = atmosphereToggleCopy(atmosphere);
	const [firstWord, ...otherWords] = introPage.headline.split(' ');
	const chapterIndex = PRIMARY_NAV_LINKS.findIndex((door) => door.id === chapter);

	return (
		<div
			className="notebook"
			data-testid="intro-home"
			data-atmosphere={atmosphere}
			data-atmosphere-ready={ready ? 'true' : undefined}
		>
			<main ref={sceneRef} className="notebook-scene">
				<div className="notebook-desk notebook-paper-day" aria-hidden="true" />
				<div className="notebook-desk notebook-paper-night" aria-hidden="true" />
				<div className="notebook-spread">
					<div className="notebook-page notebook-page-left">
						<p className="notebook-byline">
							<span>Nguyễn Duy Khánh</span> · <span>{introPage.role}</span>
						</p>
						<h1 className="notebook-title">
							{firstWord} <em>{otherWords.join(' ')}</em>
						</h1>
						<p className="notebook-pos">{introPage.partOfSpeech}</p>
						<p className="notebook-example">
							{introPage.example.before}
							<span className="notebook-marked">{introPage.example.marked}</span>
							{introPage.example.after}
						</p>
						<div className="notebook-note">
							<Handwriting text={introPage.lines[0]} ink="unfinished" className="" />
							<Handwriting text={introPage.lines[1]} ink="perhaps" className="" />
						</div>
						<nav className="notebook-contents" aria-label="Mục lục">
							{PRIMARY_NAV_LINKS.map((door, index) => (
								<Link
									key={door.id}
									className="notebook-door"
									href={door.href}
									data-testid={`cover-door-${door.id}`}
									onClick={(event) => openDoor(event, door)}
								>
									<span className="notebook-door-label">{door.label}</span>
									<span className="notebook-door-leader" aria-hidden="true" />
									<span className="notebook-door-number" aria-hidden="true">
										{index + 1}
									</span>
									<span className="notebook-door-hint">{introPage.doorHints[door.id]}</span>
								</Link>
							))}
						</nav>
					</div>
					<div className="notebook-page notebook-page-right">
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
						{reduced ? null : (
							<div
								className="notebook-grip"
								onPointerDown={(event) => void onGrab(event)}
								aria-hidden="true"
								data-testid="cover-page-edge"
							/>
						)}
					</div>
				</div>
				{chapter ? (
					<CoverChapter
						id={chapter}
						label={PRIMARY_NAV_LINKS[chapterIndex].label}
						number={chapterIndex + 1}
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
	);
}
