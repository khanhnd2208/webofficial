'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type RefObject } from 'react';

import BookSheet from '@/components/site/BookSheet';
import { Icon } from '@/components/ui/Icon';
import type { PublicCaseStudy } from '@/features/active-recall/caseStudy/types';

import { AFTER_PARAM } from './caseDraw';
import { CaseText } from './CaseText';
import { splitIntroQuote } from './introQuote';
import styles from './caseStudy.module.css';

type Phase = 'intro' | 'turning' | 'case';
type Mode = 'choose' | 'hint' | 'answer';

function prefersReducedMotion() {
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function HintPanel({
	caseStudy,
	onShowAnswer,
	answerShown,
}: {
	caseStudy: PublicCaseStudy;
	onShowAnswer: () => void;
	answerShown: boolean;
}) {
	const titleId = useId();
	const [picks, setPicks] = useState<Set<string>>(new Set());
	const [submitted, setSubmitted] = useState(false);
	const correctCount = caseStudy.hints.filter((hint) => hint.correct).length;
	const hits = caseStudy.hints.filter((hint) => hint.correct && picks.has(hint.label)).length;
	const wrong = caseStudy.hints.filter((hint) => !hint.correct && picks.has(hint.label)).length;

	return (
		<section className={styles.hint} aria-labelledby={titleId}>
			<h2 id={titleId} className={styles.panelTitle}>
				Answer hints
			</h2>
			<p className={styles.muted}>
				Which theories does this case use? Select every concept you think applies, then submit.
			</p>
			<ul className={styles.hintList}>
				{caseStudy.hints.map((hint) => {
					const picked = picks.has(hint.label);
					const verdict = !submitted
						? undefined
						: hint.correct
							? picked
								? 'hit'
								: 'missed'
							: picked
								? 'wrong'
								: undefined;
					return (
						<li key={hint.label}>
							<label className={styles.hintItem} data-verdict={verdict}>
								<input
									type="checkbox"
									checked={picked}
									disabled={submitted}
									onChange={() => {
										const next = new Set(picks);
										if (picked) next.delete(hint.label);
										else next.add(hint.label);
										setPicks(next);
									}}
								/>
								<span className={styles.hintLabel}>{hint.label}</span>
								{verdict ? (
									<span className={styles.hintVerdict}>
										{verdict === 'hit' ? 'Correct' : verdict === 'wrong' ? 'Wrong' : 'Missed'}
									</span>
								) : null}
							</label>
						</li>
					);
				})}
			</ul>
			<div className={styles.hintActions} aria-live="polite">
				{submitted ? (
					<>
						<p className={styles.hintScore}>
							You got {hits}/{correctCount} concepts right
							{wrong ? `, ${wrong} wrong` : ''}.{hits === correctCount && !wrong ? ' Spot on!' : ''}
						</p>
						{answerShown ? null : (
							<button type="button" className={styles.primaryButton} onClick={onShowAnswer}>
								Show answers
							</button>
						)}
					</>
				) : (
					<button
						type="button"
						className={styles.primaryButton}
						disabled={picks.size === 0}
						onClick={() => setSubmitted(true)}
					>
						Submit
					</button>
				)}
			</div>
		</section>
	);
}

function Answers({ caseStudy }: { caseStudy: PublicCaseStudy }) {
	return (
		<section className={styles.answers} aria-labelledby="case-answers-title">
			<h2 id="case-answers-title" className={styles.panelTitle}>
				Model answers
			</h2>
			<p className={styles.legend}>
				<mark className={styles.theory}>Highlighted text</mark> is theory from the lecture. Your own
				wording is fine.
			</p>
			{caseStudy.questions.map((question) => (
				<article key={question.label} className={styles.answerBlock}>
					<div className={styles.answerQuestion}>
						<span className={styles.questionLabel}>{question.label})</span>
						<CaseText text={question.prompt} />
					</div>
					<div className={styles.model}>
						<CaseText text={question.answer} />
					</div>
					{question.mistake ? (
						<div className={styles.mistake}>
							<p className={styles.revealTitle}>
								<Icon name="warning" size={16} aria-hidden="true" /> Common mistake
							</p>
							<CaseText text={question.mistake} />
						</div>
					) : null}
				</article>
			))}
		</section>
	);
}

function IntroQuote({ intro, className }: { intro: string; className: string }) {
	const { saying, translation } = splitIntroQuote(intro);
	return (
		<blockquote className={className}>
			<p className={styles.saying}>{saying}</p>
			{translation ? <p className={styles.translation}>{translation}</p> : null}
		</blockquote>
	);
}

/**
 * One case as a card: an intro face (title and saying) that flips to the
 * full case and questions, then a choice of hint quiz or the model answer,
 * and "Done" to return to the random picker.
 */
export function CaseStudyPlayer({
	caseStudy,
	listHref,
}: {
	caseStudy: PublicCaseStudy;
	listHref: string;
}) {
	const router = useRouter();
	const [phase, setPhase] = useState<Phase>('intro');
	const [mode, setMode] = useState<Mode>('choose');
	const [answerShown, setAnswerShown] = useState(false);
	const hintRef = useRef<HTMLDivElement>(null);
	const answerRef = useRef<HTMLDivElement>(null);
	const caseHeadingRef = useRef<HTMLHeadingElement>(null);
	const hasHints = caseStudy.hints.some((hint) => hint.correct);
	const nextHref = `${listHref}?${AFTER_PARAM}=${encodeURIComponent(caseStudy.id)}`;

	useEffect(() => {
		if (phase !== 'case') return;
		window.scrollTo({ top: 0 });
		caseHeadingRef.current?.focus({ preventScroll: true });
	}, [phase]);

	function reveal(target: RefObject<HTMLDivElement | null>) {
		window.requestAnimationFrame(() =>
			target.current?.scrollIntoView({
				behavior: prefersReducedMotion() ? 'auto' : 'smooth',
				block: 'start',
			}),
		);
	}

	function showAnswer() {
		setAnswerShown(true);
		setMode((current) => (current === 'choose' ? 'answer' : current));
		reveal(answerRef);
	}

	function finish() {
		router.push(nextHref);
	}

	return (
		<BookSheet className={styles.page}>
			<div className={styles.inner}>
				<nav className={styles.crumbs} aria-label="Navigation">
					<Link href={nextHref} className={styles.back}>
						<Icon name="arrow_back" size={16} aria-hidden="true" />
						Pick another case
					</Link>
				</nav>

				{phase !== 'case' ? (
					<div className={styles.flipStage}>
						<section
							className={styles.introCard}
							data-phase={phase}
							aria-labelledby="case-intro-title"
							onAnimationEnd={() => {
								if (phase === 'turning') setPhase('case');
							}}
						>
							<h1 id="case-intro-title" className={styles.introTitle}>
								{caseStudy.title}
							</h1>
							{caseStudy.intro ? (
								<IntroQuote intro={caseStudy.intro} className={styles.introQuote} />
							) : null}
							<p className={styles.muted}>
								<span className="tabular-nums">{caseStudy.questions.length}</span>{' '}
								{caseStudy.questions.length === 1 ? 'question' : 'questions'}
							</p>
							<button
								type="button"
								className={styles.drawButton}
								onClick={() => setPhase(prefersReducedMotion() ? 'case' : 'turning')}
								disabled={phase === 'turning'}
							>
								<Icon name="retry" size={20} aria-hidden="true" />
								Open the case
							</button>
						</section>
					</div>
				) : (
					<div className={styles.caseFace}>
						<header className={styles.head}>
							<h1 ref={caseHeadingRef} tabIndex={-1} className="book-title">
								{caseStudy.title}
							</h1>
							{caseStudy.intro ? (
								<IntroQuote intro={caseStudy.intro} className={styles.introLine} />
							) : null}
						</header>

						<section className={styles.context} aria-labelledby="case-context-title">
							<h2 id="case-context-title" className={styles.blockTitle}>
								Context
							</h2>
							<CaseText text={caseStudy.context} />
						</section>

						<section className={styles.context} aria-labelledby="case-questions-title">
							<h2 id="case-questions-title" className={styles.blockTitle}>
								Questions
							</h2>
							<ol className={styles.questionList}>
								{caseStudy.questions.map((question) => (
									<li key={question.label}>
										<span className={styles.questionLabel}>{question.label})</span>
										<CaseText text={question.prompt} />
									</li>
								))}
							</ol>
						</section>

						{mode === 'choose' ? (
							<section className={styles.options} aria-labelledby="case-options-title">
								<h2 id="case-options-title" className={styles.optionsTitle}>
									Answered on your own? Choose how to check
								</h2>
								<div className={styles.optionGrid}>
									{hasHints ? (
										<button
											type="button"
											className={styles.optionCard}
											onClick={() => {
												setMode('hint');
												reveal(hintRef);
											}}
										>
											<span className={styles.optionIcon} aria-hidden="true">
												<Icon name="quiz" size={20} />
											</span>
											<span className={styles.optionText}>
												<span className={styles.optionLabel}>1. Use answer hints</span>
												<span className={styles.optionHelp}>
													Pick the theories the case uses, submit to see what you got right, then
													read the answers.
												</span>
											</span>
										</button>
									) : null}
									<button type="button" className={styles.optionCard} onClick={showAnswer}>
										<span className={styles.optionIcon} aria-hidden="true">
											<Icon name="visibility" size={20} />
										</span>
										<span className={styles.optionText}>
											<span className={styles.optionLabel}>
												{hasHints ? '2. ' : ''}Go straight to the answers
											</span>
											<span className={styles.optionHelp}>
												Open the model answer and common mistakes for each question.
											</span>
										</span>
									</button>
								</div>
							</section>
						) : null}

						<div ref={hintRef} className={styles.anchor}>
							{mode === 'hint' ? (
								<HintPanel
									caseStudy={caseStudy}
									answerShown={answerShown}
									onShowAnswer={showAnswer}
								/>
							) : null}
						</div>

						<div ref={answerRef} className={styles.anchor}>
							{answerShown ? (
								<>
									<Answers caseStudy={caseStudy} />
									<div className={styles.finishBar}>
										<button type="button" className={styles.drawButton} onClick={finish}>
											<Icon name="check_circle" size={20} aria-hidden="true" />
											Done
										</button>
										<p className={styles.muted}>Go back to pick your next case.</p>
									</div>
								</>
							) : null}
						</div>
					</div>
				)}
			</div>
		</BookSheet>
	);
}
