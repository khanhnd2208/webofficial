'use client';

import Link from 'next/link';
import { useId, useMemo, useState, useSyncExternalStore } from 'react';

import { Icon } from '@/components/ui/Icon';
import type { CaseQuestion, PublicCaseStudy } from '@/features/active-recall/caseStudy/types';

import {
	caseStatus,
	parseCaseProgress,
	readCaseProgressRaw,
	subscribeCaseProgress,
	writeCaseProgress,
	type CaseProgress,
} from './caseProgress';
import { CaseText } from './CaseText';
import styles from './caseStudy.module.css';

/** Characters a learner writes before the model answer opens. */
export const CASE_MIN_ANSWER_LENGTH = 20;

function lessonLabel(item: { lessonNumber: number; lessonTitle: string }) {
	if (!item.lessonNumber) return item.lessonTitle;
	return `Bài ${item.lessonNumber}${item.lessonTitle ? ` · ${item.lessonTitle}` : ''}`;
}

function HintPanel({
	caseStudy,
	progress,
	save,
}: {
	caseStudy: PublicCaseStudy;
	progress: CaseProgress;
	save: (next: Partial<CaseProgress>) => void;
}) {
	const [open, setOpen] = useState(false);
	const panelId = useId();
	const picks = new Set(progress.hintPicks);
	const checked = progress.hintChecked;
	const correctCount = caseStudy.hints.filter((hint) => hint.correct).length;
	const hits = caseStudy.hints.filter((hint) => hint.correct && picks.has(hint.label)).length;
	const wrongPicks = caseStudy.hints.filter(
		(hint) => !hint.correct && picks.has(hint.label),
	).length;
	const expanded = open || checked;

	return (
		<section className={styles.hint} aria-labelledby={`${panelId}-title`}>
			<div className={styles.hintHead}>
				<div className="min-w-0">
					<h2 id={`${panelId}-title`} className={styles.blockTitle}>
						Gợi ý: case này dùng lý thuyết nào?
					</h2>
					<p className={styles.muted}>
						Chọn các khái niệm bạn cho là liên quan, rồi kiểm tra. Không bắt buộc.
					</p>
				</div>
				{!checked ? (
					<button
						type="button"
						className={styles.ghostButton}
						aria-expanded={expanded}
						aria-controls={panelId}
						onClick={() => setOpen((value) => !value)}
					>
						{expanded ? 'Thu gọn' : 'Mở gợi ý'}
					</button>
				) : null}
			</div>
			{expanded ? (
				<div id={panelId}>
					<ul className={styles.hintList}>
						{caseStudy.hints.map((hint) => {
							const picked = picks.has(hint.label);
							const verdict = !checked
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
											disabled={checked}
											onChange={() => {
												const next = new Set(picks);
												if (picked) next.delete(hint.label);
												else next.add(hint.label);
												save({ hintPicks: [...next] });
											}}
										/>
										<span className={styles.hintLabel}>{hint.label}</span>
										{verdict ? (
											<span className={styles.hintVerdict}>
												{verdict === 'hit'
													? 'Đúng'
													: verdict === 'missed'
														? 'Bỏ sót'
														: 'Không dùng'}
											</span>
										) : null}
									</label>
								</li>
							);
						})}
					</ul>
					<div className={styles.hintActions} aria-live="polite">
						{checked ? (
							<>
								<p className={styles.hintScore}>
									Bạn chọn đúng {hits}/{correctCount} khái niệm
									{wrongPicks ? `, ${wrongPicks} khái niệm không dùng trong case` : ''}.
								</p>
								<button
									type="button"
									className={styles.ghostButton}
									onClick={() => save({ hintChecked: false, hintPicks: [] })}
								>
									Chọn lại
								</button>
							</>
						) : (
							<button
								type="button"
								className={styles.primaryButton}
								disabled={picks.size === 0}
								onClick={() => save({ hintChecked: true })}
							>
								Kiểm tra
							</button>
						)}
					</div>
				</div>
			) : null}
		</section>
	);
}

function QuestionCard({
	question,
	progress,
	save,
}: {
	question: CaseQuestion;
	progress: CaseProgress;
	save: (next: Partial<CaseProgress>) => void;
}) {
	const fieldId = useId();
	const answer = progress.answers[question.label] ?? '';
	const revealed = progress.revealed.includes(question.label);
	const length = answer.trim().length;
	const ready = length >= CASE_MIN_ANSWER_LENGTH;

	return (
		<section className={styles.question} aria-labelledby={`${fieldId}-title`}>
			<h2 id={`${fieldId}-title`} className={styles.questionHead}>
				<span className={styles.questionLabel}>Câu {question.label}</span>
			</h2>
			<CaseText text={question.prompt} className={styles.questionPrompt} />
			<label htmlFor={fieldId} className={styles.fieldLabel}>
				Câu trả lời của bạn
			</label>
			<textarea
				id={fieldId}
				className={styles.answerField}
				value={answer}
				rows={6}
				placeholder="Viết câu trả lời, dẫn chứng từ case và gọi tên lý thuyết…"
				onChange={(event) =>
					save({ answers: { ...progress.answers, [question.label]: event.target.value } })
				}
			/>
			<div className={styles.answerBar}>
				<span className={styles.muted}>
					{revealed
						? 'Đã mở đáp án mẫu. Bạn vẫn có thể sửa bài.'
						: ready
							? 'Bài được lưu trên trình duyệt này.'
							: `Viết ít nhất ${CASE_MIN_ANSWER_LENGTH} ký tự để mở đáp án mẫu (${length}/${CASE_MIN_ANSWER_LENGTH}).`}
				</span>
				<button
					type="button"
					className={revealed ? styles.ghostButton : styles.primaryButton}
					disabled={!revealed && !ready}
					aria-expanded={revealed}
					onClick={() =>
						save({
							revealed: revealed
								? progress.revealed.filter((label) => label !== question.label)
								: [...progress.revealed, question.label],
						})
					}
				>
					{revealed ? 'Ẩn đáp án mẫu' : 'Xem đáp án mẫu'}
				</button>
			</div>
			{revealed ? (
				<div className={styles.reveal}>
					<div className={styles.model}>
						<p className={styles.revealTitle}>Đáp án mẫu</p>
						<CaseText text={question.answer} />
						<p className={styles.legend}>
							<mark className={styles.theory}>Phần tô màu</mark> là lý thuyết từ bài giảng.
						</p>
					</div>
					{question.mistake ? (
						<div className={styles.mistake}>
							<p className={styles.revealTitle}>
								<Icon name="warning" size={16} aria-hidden="true" /> Lỗi thường gặp
							</p>
							<CaseText text={question.mistake} />
						</div>
					) : null}
				</div>
			) : null}
		</section>
	);
}

export function CaseStudyPlayer({
	caseStudy,
	courseTitle,
	listHref,
	previousHref,
	nextHref,
}: {
	caseStudy: PublicCaseStudy;
	courseTitle: string;
	listHref: string;
	previousHref: string | null;
	nextHref: string | null;
}) {
	const raw = useSyncExternalStore(
		subscribeCaseProgress,
		() => readCaseProgressRaw(caseStudy.id),
		() => null,
	);
	const progress = useMemo(() => parseCaseProgress(raw), [raw]);
	const save = (next: Partial<CaseProgress>) =>
		writeCaseProgress(caseStudy.id, { ...progress, ...next });
	const done = caseStatus(progress, caseStudy.questions.length) === 'done';
	const lesson = lessonLabel(caseStudy);

	return (
		<main className={styles.page}>
			<div className={styles.inner}>
				<nav className={styles.crumbs} aria-label="Điều hướng">
					<Link href={listHref} className={styles.back}>
						<Icon name="arrow_back" size={16} aria-hidden="true" />
						Danh sách case
					</Link>
				</nav>
				<header className={styles.head}>
					<p className={styles.kicker} title={lesson ? `${courseTitle} · ${lesson}` : courseTitle}>
						Case Study{caseStudy.lessonNumber ? ` · Bài ${caseStudy.lessonNumber}` : ''}
					</p>
					<h1 className={styles.title}>
						<span className={styles.titleNum}>Case {caseStudy.number}</span> {caseStudy.title}
					</h1>
				</header>

				<section className={styles.context} aria-labelledby="case-context-title">
					<h2 id="case-context-title" className={styles.blockTitle}>
						Bối cảnh
					</h2>
					<CaseText text={caseStudy.context} />
				</section>

				{caseStudy.hints.length ? (
					<HintPanel caseStudy={caseStudy} progress={progress} save={save} />
				) : null}

				{caseStudy.questions.map((question) => (
					<QuestionCard key={question.label} question={question} progress={progress} save={save} />
				))}

				{done ? (
					<p className={styles.done} role="status">
						<Icon name="check_circle" size={18} aria-hidden="true" /> Bạn đã làm xong case này. So
						sánh bài của mình với đáp án mẫu và lỗi thường gặp nhé.
					</p>
				) : null}

				<nav className={styles.pager} aria-label="Case khác">
					{previousHref ? (
						<Link href={previousHref} className={styles.pagerLink}>
							<Icon name="chevron_left" size={18} aria-hidden="true" /> Case trước
						</Link>
					) : (
						<span />
					)}
					{nextHref ? (
						<Link href={nextHref} className={styles.pagerLink} data-next="true">
							Case tiếp theo <Icon name="chevron_right" size={18} aria-hidden="true" />
						</Link>
					) : (
						<Link href={listHref} className={styles.pagerLink} data-next="true">
							Về danh sách <Icon name="chevron_right" size={18} aria-hidden="true" />
						</Link>
					)}
				</nav>
				<p className={styles.note}>
					Bài làm chỉ lưu trên trình duyệt này, không gửi cho giảng viên.
				</p>
			</div>
		</main>
	);
}
