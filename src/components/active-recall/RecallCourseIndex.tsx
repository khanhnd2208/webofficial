'use client';

import Link from 'next/link';
import { useMemo, useSyncExternalStore } from 'react';

import { parseDeckHeading } from '@/features/active-recall/deckHeading';
import BookSheet from '@/components/site/BookSheet';
import { Icon } from '@/components/ui/Icon';

import type { PublicRecallLetter } from '@/features/active-recall/letters/types';

import { parseProgressSnapshot, progressSnapshot, subscribeDeckProgress } from './deckProgress';
import RecallLetters from './RecallLetters';
import styles from './RecallCourseIndex.module.css';

export type RecallIndexDeck = {
	id: string;
	href: string;
	title: string;
	lessonLabel: string;
	description: string;
	cardIds: string[];
};

export type RecallIndexGroup = {
	id: string;
	title: string;
	decks: RecallIndexDeck[];
};

const RING_RADIUS = 17;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

function LessonBadge({
	number,
	ratio,
	done,
}: {
	number: string | null;
	ratio: number;
	done: boolean;
}) {
	const showRing = !done && ratio > 0;
	return (
		<span className={styles.num} data-progress={showRing || undefined} aria-hidden="true">
			{showRing ? (
				<svg className={styles.numRing} viewBox="0 0 40 40" focusable="false">
					<circle className={styles.numRingTrack} cx="20" cy="20" r={RING_RADIUS} />
					<circle
						className={styles.numRingFill}
						cx="20"
						cy="20"
						r={RING_RADIUS}
						strokeDasharray={RING_CIRCUMFERENCE}
						strokeDashoffset={RING_CIRCUMFERENCE * (1 - ratio)}
					/>
				</svg>
			) : null}
			{done ? (
				<Icon name="check" size={17} />
			) : number ? (
				<span className={styles.numValue}>{number}</span>
			) : (
				<Icon name="layers" size={16} />
			)}
		</span>
	);
}

/**
 * Decks as numbered lesson lists with this browser's progress: where to pick
 * up, how much of each lesson is known, and (for one course) the mixed test.
 * One course passes a single group; the My space library passes one per course.
 */
export default function RecallCourseIndex({
	kicker = 'Ôn tập · Active Recall',
	title,
	groups,
	testHref,
	caseStudy,
	letters = [],
}: {
	kicker?: string;
	title: string;
	groups: RecallIndexGroup[];
	testHref?: string;
	/** Case Study entry under the last lesson, when the lecturer switched it on. */
	caseStudy?: { href: string };
	/** Letters from the lecturer, opened from the envelope beside the kicker. */
	letters?: PublicRecallLetter[];
}) {
	const decks = useMemo(() => groups.flatMap((group) => group.decks), [groups]);
	const snapshot = useSyncExternalStore(
		subscribeDeckProgress,
		() => progressSnapshot(decks),
		() => '[]',
	);
	const progress = useMemo(() => parseProgressSnapshot(snapshot), [snapshot]);
	const toRow = (deck: RecallIndexDeck) => {
		const heading = parseDeckHeading(deck.title, deck.lessonLabel);
		const stats = progress.get(deck.id);
		const total = deck.cardIds.length;
		const known = Math.min(stats?.known ?? 0, total);
		const ratio = total > 0 ? known / total : 0;
		return { deck, heading, stats, total, known, ratio, done: total > 0 && known === total };
	};
	const sections = groups.map((group) => {
		const sectionRows = group.decks.map(toRow);
		const doneCount = sectionRows.filter((row) => row.done).length;
		return { ...group, rows: sectionRows, doneCount };
	});
	const rows = sections.flatMap((section) => section.rows);
	const totalCards = rows.reduce((sum, row) => sum + row.total, 0);
	const knownCards = rows.reduce((sum, row) => sum + row.known, 0);
	const knownPercent = totalCards > 0 ? Math.round((knownCards / totalCards) * 100) : 0;
	const resume = rows
		.filter((row) => row.stats?.started && !row.done)
		.sort((left, right) => (right.stats?.studiedAt ?? 0) - (left.stats?.studiedAt ?? 0))[0];

	return (
		<BookSheet className={styles.page}>
			<div className={styles.inner}>
				<header className={styles.head}>
					<div className={styles.kickerRow}>
						<p className="book-kicker">{kicker}</p>
						<RecallLetters letters={letters} />
					</div>
					<h1 className="book-title">{title}</h1>
					<p className="book-lead">
						Đọc câu hỏi, tự trả lời trong đầu, rồi lật thẻ và tự chấm. Thẻ nào chưa nhớ sẽ được ôn
						lại.
					</p>
					<div className={styles.overall}>
						<p className={styles.overallText}>
							{sections.length > 1 ? (
								<>
									<span className="tabular-nums">{sections.length}</span> môn ·{' '}
								</>
							) : null}
							<span className="tabular-nums">{rows.length}</span> bài ·{' '}
							<span className="tabular-nums">{totalCards}</span> thẻ
							{knownCards > 0 ? (
								<>
									{' '}
									·{' '}
									<strong className="tabular-nums">
										Đã nhớ {knownCards} ({knownPercent}%)
									</strong>
								</>
							) : null}
						</p>
						{knownCards > 0 ? (
							<div
								className={styles.meter}
								role="meter"
								aria-label="Thẻ đã nhớ của tất cả các bài"
								aria-valuemin={0}
								aria-valuemax={totalCards}
								aria-valuenow={knownCards}
							>
								<span style={{ width: `${(knownCards / Math.max(totalCards, 1)) * 100}%` }} />
							</div>
						) : null}
					</div>
				</header>

				{resume || testHref ? (
					<div className={styles.actions} data-pair={resume && testHref ? 'true' : undefined}>
						{resume ? (
							<Link href={resume.deck.href} className={styles.resume}>
								<span className={styles.actionIcon} aria-hidden="true">
									<Icon name="play_arrow" size={20} />
								</span>
								<span className={styles.actionText}>
									<span className={styles.actionLabel}>Tiếp tục ôn</span>
									<span className={styles.actionTitle}>
										{resume.heading.number ? `Bài ${resume.heading.number} · ` : ''}
										{resume.heading.title}
									</span>
									<span className={styles.actionMeta}>
										{resume.stats && resume.stats.currentIndex >= 0
											? `Đang ở thẻ ${resume.stats.currentIndex + 1}/${resume.total} · `
											: ''}
										Đã nhớ {resume.known}/{resume.total}
									</span>
								</span>
								<Icon
									name="arrow_forward"
									size={18}
									className={styles.actionArrow}
									aria-hidden="true"
								/>
							</Link>
						) : null}
						{testHref ? (
							<Link href={testHref} className={styles.test}>
								<span className={styles.actionIcon} aria-hidden="true">
									<Icon name="quiz" size={20} />
								</span>
								<span className={styles.actionText}>
									<span className={styles.actionTitle}>Test yourself</span>
									<span className={styles.actionMeta}>
										Trộn câu hỏi từ các bài bạn chọn và đấu với boss.
									</span>
								</span>
								<Icon
									name="arrow_forward"
									size={18}
									className={styles.actionArrow}
									aria-hidden="true"
								/>
							</Link>
						) : null}
					</div>
				) : null}

				{rows.length === 0 ? (
					<p className={styles.empty}>Chưa có bộ thẻ nào được xuất bản.</p>
				) : null}
				{sections.map((section) => (
					<section
						key={section.id}
						className={styles.section}
						aria-labelledby={`recall-group-${section.id}`}
					>
						<div className={styles.sectionHead}>
							<h2 id={`recall-group-${section.id}`} className={styles.sectionTitle}>
								{section.title}
							</h2>
							{section.doneCount > 0 ? (
								<span className={styles.sectionMeta}>
									Đã xong {section.doneCount}/{section.rows.length} bài
								</span>
							) : sections.length > 1 ? (
								<span className={styles.sectionMeta}>{section.rows.length} bài</span>
							) : null}
						</div>
						<ol className={styles.list}>
							{section.rows.map(({ deck, heading, stats, total, known, ratio, done }) => {
								const status = done
									? 'Đã nhớ hết'
									: known > 0
										? `Đã nhớ ${known}/${total}`
										: stats?.started
											? 'Đang học'
											: null;
								return (
									<li key={deck.id}>
										<Link href={deck.href} className={styles.row} data-done={done || undefined}>
											<LessonBadge number={heading.number} ratio={ratio} done={done} />
											<span className={styles.rowBody}>
												<span className={styles.rowTitle}>
													{heading.number ? (
														<span className="sr-only">Bài {heading.number}: </span>
													) : null}
													{heading.title}
												</span>
												{deck.description ? (
													<span className={styles.rowDescription}>{deck.description}</span>
												) : null}
												<span className={styles.rowMeta}>
													<span className="tabular-nums">{total} thẻ</span>
													{status ? (
														<span
															className={styles.rowStatus}
															data-done={done || undefined}
															data-active={known > 0 && !done ? 'true' : undefined}
														>
															{status}
														</span>
													) : null}
												</span>
												{known > 0 && !done ? (
													<span className={styles.rowBar} aria-hidden="true">
														<span style={{ width: `${ratio * 100}%` }} />
													</span>
												) : null}
											</span>
											<Icon
												name="chevron_right"
												size={18}
												className={styles.chevron}
												aria-hidden="true"
											/>
										</Link>
									</li>
								);
							})}
						</ol>
					</section>
				))}
				{caseStudy ? (
					<section className={styles.section} aria-labelledby="recall-case-study">
						<div className={styles.sectionHead}>
							<h2 id="recall-case-study" className={styles.sectionTitle}>
								Vận dụng
							</h2>
						</div>
						<Link href={caseStudy.href} className={styles.test}>
							<span className={styles.actionIcon} aria-hidden="true">
								<Icon name="assignment" size={20} />
							</span>
							<span className={styles.actionText}>
								<span className={styles.actionTitle}>Case Study</span>
								<span className={styles.actionMeta}>
									Rút một tình huống ngẫu nhiên, tự trả lời rồi so với đáp án mẫu.
								</span>
							</span>
							<Icon
								name="arrow_forward"
								size={18}
								className={styles.actionArrow}
								aria-hidden="true"
							/>
						</Link>
					</section>
				) : null}
				<p className={styles.note}>Tiến độ chỉ lưu trên trình duyệt này, không cần đăng nhập.</p>
			</div>
		</BookSheet>
	);
}
