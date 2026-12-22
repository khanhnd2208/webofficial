'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

import BookSheet from '@/components/site/BookSheet';
import { Icon } from '@/components/ui/Icon';
import type { PublicCaseStudyListItem } from '@/features/active-recall/caseStudy/types';

import { AFTER_PARAM, pickRandomCase } from './caseDraw';
import styles from './caseStudy.module.css';
import { CreatorSurvey } from './CreatorSurvey';

const ROLL_MS = 900;
const ROLL_STEP_MS = 80;

function prefersReducedMotion() {
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The Case Study start screen: one button draws a random case (unsolved
 * never revealing how many exist. No history is kept, so a case met again is
 * read again or skipped by drawing the next one.
 */
export function CaseStudyIndex({
	title,
	cases,
	basePath,
	backHref,
	backLabel,
}: {
	title: string;
	cases: PublicCaseStudyListItem[];
	/** Each case opens at `${basePath}/${id}`. */
	basePath: string;
	backHref: string;
	backLabel: string;
}) {
	const router = useRouter();
	const [rolling, setRolling] = useState<PublicCaseStudyListItem | null>(null);
	const timers = useRef<number[]>([]);
	const hrefOf = (id: string) => `${basePath}/${encodeURIComponent(id)}`;

	useEffect(() => {
		const pending = timers.current;
		return () => pending.forEach((id) => window.clearTimeout(id));
	}, []);

	function draw() {
		const id = pickRandomCase(
			cases.map((item) => item.id),
			new URLSearchParams(window.location.search).get(AFTER_PARAM),
		);
		const chosen = cases.find((item) => item.id === id);
		if (!chosen) return;
		router.prefetch(hrefOf(chosen.id));
		if (prefersReducedMotion() || cases.length < 2) {
			setRolling(chosen);
			router.push(hrefOf(chosen.id));
			return;
		}
		const steps = Math.floor(ROLL_MS / ROLL_STEP_MS);
		for (let step = 0; step < steps; step += 1) {
			timers.current.push(
				window.setTimeout(() => {
					setRolling(cases[Math.floor(Math.random() * cases.length)]);
				}, step * ROLL_STEP_MS),
			);
		}
		timers.current.push(
			window.setTimeout(() => {
				setRolling(chosen);
				router.push(hrefOf(chosen.id));
			}, ROLL_MS),
		);
	}

	return (
		<BookSheet className={styles.page}>
			<div className={styles.inner}>
				<nav className={styles.crumbs} aria-label="Navigation">
					<Link href={backHref} className={styles.back}>
						<Icon name="arrow_back" size={16} aria-hidden="true" />
						{backLabel}
					</Link>
				</nav>
				<header className={styles.head}>
					<p className="book-kicker">Case Study · {title}</p>
					<h1 className="book-title">Solve a case</h1>
					<p className="book-lead">
						You get a random case. Read the intro, open the card to see the full case and its
						questions, answer on your own, then check with the hints or the model answers.
					</p>
				</header>

				<section className={styles.stage} aria-label="Draw a random case">
					<div
						className={styles.stageDisplay}
						aria-live="polite"
						data-rolling={rolling ? 'true' : undefined}
						aria-busy={rolling ? true : undefined}
					>
						{rolling ? (
							<>
								<span className={styles.stageNum}>Case {rolling.number}</span>
								<span className={styles.stageTitle}>{rolling.title}</span>
							</>
						) : (
							<>
								<span className={styles.stageIcon} aria-hidden="true">
									<Icon name="shuffle" size={28} />
								</span>
								<span className={styles.stageTitle}>Your next case is waiting</span>
								<span className={styles.muted}>Every draw is a new situation.</span>
							</>
						)}
					</div>
					<button
						type="button"
						className={styles.drawButton}
						onClick={draw}
						disabled={Boolean(rolling)}
					>
						<Icon name="shuffle" size={20} aria-hidden="true" />
						{rolling ? 'Drawing…' : 'Draw a random case'}
					</button>
				</section>
			</div>
			<CreatorSurvey scope={basePath} />
		</BookSheet>
	);
}
