import Link from 'next/link';
import type { ReactNode } from 'react';

import PenTrace from './PenTrace';
import { followInNotebook, pageNumber, type Chapter } from './notebookAddress';
import type { Place } from './pageTurn';

export interface SpreadState {
	open: boolean;
	leaf: Place['leaf'];
	/** Handwriting appears as it is written the first time a spread is read, and stays from then on. */
	ink: 'blank' | 'writing' | 'dry';
}

/** Two facing pages. All spreads lie in the same place; only the open one can be seen or reached. */
export function Spread({
	chapter,
	state,
	left,
	right,
}: {
	chapter: Chapter;
	state: SpreadState;
	left: ReactNode;
	right: ReactNode;
}) {
	return (
		<div
			className="notebook-spread"
			data-spread={chapter}
			data-open={state.open ? '' : undefined}
			data-leaf={state.leaf}
			data-ink={state.ink}
			inert={!state.open}
		>
			<div className="notebook-page notebook-page-left">{left}</div>
			<div className="notebook-page notebook-page-right">{right}</div>
		</div>
	);
}

/** A simulated handwritten line: real text for readers and search, drawn ink for the eye. */
export function Handwriting({
	text,
	ink,
	className = '',
}: {
	text: string;
	ink: string;
	className?: string;
}) {
	return (
		<p className={`notebook-hand ${className}`}>
			<span className="sr-only">{text}</span>
			<span className={`notebook-ink notebook-ink-${ink}`} aria-hidden="true">
				<PenTrace ink={ink} />
			</span>
		</p>
	);
}

/** The first line of a chapter's left-hand page, where the reader lands after a turn. */
export function ChapterHeading({ number, title }: { number: number; title: string }) {
	return (
		<>
			<p className="notebook-byline">Chương {number}</p>
			<h1 className="notebook-chapter-title" data-title="0" tabIndex={-1}>
				{title}
			</h1>
		</>
	);
}

/** A row of a list set like a table of contents: name, dotted leader, and what closes the line. */
export function LeaderRow({ label, end }: { label: ReactNode; end: ReactNode }) {
	return (
		<>
			<span className="notebook-row-label">{label}</span>
			<span className="notebook-row-leader" aria-hidden="true" />
			<span className="notebook-row-end">{end}</span>
		</>
	);
}

/** Printed foot of a page: its number, and the way to the pages before and after it. */
export function PageFoot({
	chapter,
	leaf,
	turnLeaf,
	next,
}: {
	chapter: Chapter;
	leaf: Place['leaf'];
	turnLeaf: (leaf: Place['leaf']) => void;
	next?: { href: string; label: string };
}) {
	return (
		<nav className="notebook-foot" aria-label="Lật trang">
			<span className="notebook-foot-back">
				{leaf === 0 ? (
					<Link href="/" onClick={followInNotebook}>
						← Mục lục
					</Link>
				) : (
					<button type="button" className="notebook-single-only" onClick={() => turnLeaf(0)}>
						← Trang trước
					</button>
				)}
			</span>
			<span className="notebook-folio">{pageNumber(chapter, leaf)}</span>
			<span className="notebook-foot-next">
				{leaf === 0 ? (
					<button type="button" className="notebook-single-only" onClick={() => turnLeaf(1)}>
						Trang sau →
					</button>
				) : next ? (
					<Link href={next.href} onClick={followInNotebook}>
						{next.label} →
					</Link>
				) : null}
			</span>
		</nav>
	);
}
