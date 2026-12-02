'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, type RefObject } from 'react';

import { Icon } from '@/components/ui/Icon';
import type { PublicCaseStudy } from '@/features/active-recall/caseStudy/types';

import { markCaseDone } from './caseProgress';
import { CaseText } from './CaseText';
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
				Gợi ý trả lời
			</h2>
			<p className={styles.muted}>
				Case này dùng những lý thuyết nào? Chọn tất cả khái niệm bạn thấy đúng rồi nộp.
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
										{verdict === 'hit' ? 'Đúng' : verdict === 'wrong' ? 'Sai' : 'Bỏ sót'}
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
							Bạn chọn đúng {hits}/{correctCount} khái niệm
							{wrong ? `, chọn sai ${wrong}` : ''}.
							{hits === correctCount && !wrong ? ' Chính xác!' : ''}
						</p>
						{answerShown ? null : (
							<button type="button" className={styles.primaryButton} onClick={onShowAnswer}>
								Xem đáp án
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
						Nộp bài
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
				Đáp án mẫu
			</h2>
			<p className={styles.legend}>
				<mark className={styles.theory}>Phần tô màu</mark> là lý thuyết trong bài giảng. Bạn diễn
				đạt bằng lời của mình vẫn được.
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
								<Icon name="warning" size={16} aria-hidden="true" /> Lỗi hay gặp
							</p>
							<CaseText text={question.mistake} />
						</div>
					) : null}
				</article>
			))}
		</section>
	);
}

/**
 * One case as a card: an intro face (number, title, teaser) that flips to the
 * full case and questions, then a choice of hint quiz or the model answer,
 * and "Hoàn thành" to return to the random picker.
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
	const lesson = caseStudy.lessonNumber ? `Bài ${caseStudy.lessonNumber}` : caseStudy.lessonTitle;
	const hasHints = caseStudy.hints.some((hint) => hint.correct);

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
		markCaseDone(caseStudy.id);
		router.push(listHref);
	}

	return (
		<main className={styles.page}>
			<div className={styles.inner}>
				<nav className={styles.crumbs} aria-label="Điều hướng">
					<Link href={listHref} className={styles.back}>
						<Icon name="arrow_back" size={16} aria-hidden="true" />
						Chọn case khác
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
							<p className={styles.kicker}>Case Study{lesson ? ` · ${lesson}` : ''}</p>
							<p className={styles.introNum}>Case {caseStudy.number}</p>
							<h1 id="case-intro-title" className={styles.introTitle}>
								{caseStudy.title}
							</h1>
							{caseStudy.intro ? (
								<blockquote className={styles.introQuote}>{caseStudy.intro}</blockquote>
							) : null}
							<p className={styles.muted}>
								<span className="tabular-nums">{caseStudy.questions.length}</span> câu hỏi
							</p>
							<button
								type="button"
								className={styles.drawButton}
								onClick={() => setPhase(prefersReducedMotion() ? 'case' : 'turning')}
								disabled={phase === 'turning'}
							>
								<Icon name="retry" size={20} aria-hidden="true" />
								Lật xem case
							</button>
						</section>
					</div>
				) : (
					<div className={styles.caseFace}>
						<header className={styles.head}>
							<p className={styles.kicker}>Case Study{lesson ? ` · ${lesson}` : ''}</p>
							<h1 ref={caseHeadingRef} tabIndex={-1} className={styles.title}>
								<span className={styles.titleNum}>Case {caseStudy.number}</span> {caseStudy.title}
							</h1>
							{caseStudy.intro ? <p className={styles.introLine}>{caseStudy.intro}</p> : null}
						</header>

						<section className={styles.context} aria-labelledby="case-context-title">
							<h2 id="case-context-title" className={styles.blockTitle}>
								Bối cảnh
							</h2>
							<CaseText text={caseStudy.context} />
						</section>

						<section className={styles.context} aria-labelledby="case-questions-title">
							<h2 id="case-questions-title" className={styles.blockTitle}>
								Câu hỏi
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
									Tự trả lời xong rồi? Chọn cách kiểm tra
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
												<span className={styles.optionLabel}>1. Xem gợi ý trả lời</span>
												<span className={styles.optionHelp}>
													Chọn các lý thuyết case dùng tới, nộp để biết đúng sai, rồi xem đáp án.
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
												{hasHints ? '2. ' : ''}Xem trực tiếp đáp án
											</span>
											<span className={styles.optionHelp}>
												Mở ngay đáp án mẫu và lỗi hay gặp của từng câu.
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
											Hoàn thành
										</button>
										<p className={styles.muted}>Quay lại để chọn case tiếp theo.</p>
									</div>
								</>
							) : null}
						</div>
					</div>
				)}
				<p className={styles.note}>
					Tiến độ chỉ lưu trên trình duyệt này, không gửi cho giảng viên.
				</p>
			</div>
		</main>
	);
}
