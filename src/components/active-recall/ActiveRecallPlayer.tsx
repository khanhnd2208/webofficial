'use client';

import Link from 'next/link';
import {
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
	useSyncExternalStore,
	type PointerEvent as ReactPointerEvent,
} from 'react';

import type { ActiveRecallStudyDeck } from '@/features/active-recall';
import {
	recallHasContent,
	recallPreviewText,
	recallToStoredHtml,
} from '@/features/active-recall/richText';
import { Icon } from '@/components/ui/Icon';

import {
	markCardKnown,
	readDeckProgress,
	subscribeDeckProgress,
	writeDeckProgress,
} from './deckProgress';
import {
	DEFAULT_READING_SIZE,
	readStoredReadingSize,
	subscribeReadingSize,
	writeStoredReadingSize,
} from './readingSize';
import { RecallTrail } from './RecallTrail';
import trail from './recallTrail.module.css';
import RecallFinishPanel from './RecallFinishPanel';
import RecallLanguageSwitch, { type RecallLanguage } from './RecallLanguageSwitch';
import RecallOptionsMenu from './RecallOptionsMenu';
import { splitAnswerExample } from './test-yourself/answerParts';
import { usePresentationMode } from './usePresentationMode';
import { useRecallStudy } from './useRecallStudy';
import { useScrollOverflow } from './useScrollOverflow';
import './recall-player.css';

type CardGesture = {
	x: number;
	y: number;
	skip: boolean;
	touch: boolean;
	/** The card follows a sideways finger; off once the gesture reads as a scroll or a selection. */
	canDrag: boolean;
	dragging: boolean;
};
/** Which side the next card slides in from: after Next or grading, after Back, or none for a flip. */
type CardEnter = 'next' | 'prev' | null;
/** `review` runs only the cards not yet marked known. */
type Scope = 'all' | 'review' | 'focus';

function shuffle<T>(items: T[]) {
	const next = [...items];
	for (let index = next.length - 1; index > 0; index -= 1) {
		const swap = Math.floor(Math.random() * (index + 1));
		[next[index], next[swap]] = [next[swap]!, next[index]!];
	}
	return next;
}

function hasTextSelection() {
	const selection = window.getSelection();
	return Boolean(selection && !selection.isCollapsed && selection.toString().trim());
}

const CARD_DRAG_PX = 8;
const CARD_SWIPE_PX = 56;

function RecallText({
	children,
	structured = false,
}: {
	children: string;
	/** Separates trailing "Example:" / "Ví dụ:" blocks into a calm editorial callout. */
	structured?: boolean;
}) {
	const html = useMemo(() => recallToStoredHtml(children), [children]);
	const parts = useMemo(() => (structured ? splitAnswerExample(html) : null), [html, structured]);
	if (parts?.example) {
		return (
			<div className="recall-text">
				<div
					className="recall-answer-main"
					suppressHydrationWarning
					dangerouslySetInnerHTML={{ __html: parts.main }}
				/>
				<aside className="recall-example" aria-label="Ví dụ">
					<p className="recall-example-label">Ví dụ</p>
					<div
						className="recall-example-body"
						suppressHydrationWarning
						dangerouslySetInnerHTML={{ __html: parts.example }}
					/>
				</aside>
			</div>
		);
	}
	return (
		<div
			className="recall-text"
			suppressHydrationWarning
			dangerouslySetInnerHTML={{ __html: html }}
		/>
	);
}

function RecallSplitPane({
	label,
	html,
	emptyLabel,
	structured = false,
}: {
	label: string;
	html: string;
	emptyLabel: string;
	structured?: boolean;
}) {
	return (
		<section className="recall-split-pane" aria-label={label}>
			<p className="recall-split-label">{label}</p>
			{recallHasContent(html) ? (
				<RecallText structured={structured}>{html}</RecallText>
			) : (
				<p className="recall-split-empty">{emptyLabel}</p>
			)}
		</section>
	);
}

/**
 * One deck, one card at a time: think of the answer, flip, then say honestly
 * whether it was there. "Đã nhớ" / "Chưa nhớ" are kept on this device so the
 * finish screen and the deck lists can offer the cards still to learn.
 */
export default function ActiveRecallPlayer({
	deck,
	backHref,
	backLabel,
	showViToggle = false,
	surface,
	classSlug,
	testHref,
}: {
	deck: ActiveRecallStudyDeck;
	backHref?: string;
	backLabel?: string;
	showViToggle?: boolean;
	surface?: 'teaching';
	classSlug?: string;
	/** "Test yourself" for this deck: a boss quizzes the learner. */
	testHref?: string;
}) {
	const recordStudy = useRecallStudy(deck.id, classSlug);
	const originalIds = useMemo(() => deck.cards.map((card) => card.id), [deck.cards]);
	const [ids, setIds] = useState(originalIds);
	const [currentId, setCurrentId] = useState(deck.cards[0]?.id ?? '');
	const [revealed, setRevealed] = useState(false);
	const [finished, setFinished] = useState(false);
	const [shuffled, setShuffled] = useState(false);
	const [scope, setScope] = useState<Scope>('all');
	const [viMode, setViMode] = useState(false);
	const [splitView, setSplitView] = useState(false);
	const [hydrated, setHydrated] = useState(false);
	const readingSize = useSyncExternalStore(
		subscribeReadingSize,
		readStoredReadingSize,
		() => DEFAULT_READING_SIZE,
	);
	const marksKey = useSyncExternalStore(
		subscribeDeckProgress,
		() => {
			const { known, again } = readDeckProgress(deck.id);
			return JSON.stringify([known, again]);
		},
		() => '',
	);
	const rootRef = useRef<HTMLElement>(null);
	const cardBodyRef = useRef<HTMLDivElement>(null);
	const cardRef = useRef<HTMLElement>(null);
	const cardGesture = useRef<CardGesture>({
		x: 0,
		y: 0,
		skip: false,
		touch: false,
		canDrag: false,
		dragging: false,
	});
	const [enter, setEnter] = useState<CardEnter>(null);
	const byId = useMemo(() => new Map(deck.cards.map((card) => [card.id, card])), [deck.cards]);
	const { known, again } = useMemo(() => {
		const [yes, no] = JSON.parse(marksKey || '[]') as [string[]?, string[]?];
		const valid = (list?: string[]) =>
			Array.isArray(list) ? list.filter((id) => byId.has(id)) : [];
		const known = new Set(valid(yes));
		return { known, again: new Set(valid(no).filter((id) => !known.has(id))) };
	}, [byId, marksKey]);
	const hasVi = useMemo(
		() =>
			showViToggle &&
			deck.cards.some(
				(card) => recallHasContent(card.questionVi) || recallHasContent(card.answerVi),
			),
		[deck.cards, showViToggle],
	);
	const currentIndex = Math.max(0, ids.indexOf(currentId));
	const card = byId.get(currentId) ?? deck.cards[0];
	const language: RecallLanguage = !hasVi ? 'en' : splitView ? 'split' : viMode ? 'vi' : 'en';
	const { presentation, fallbackPresentation, leavePresentation, togglePresentation } =
		usePresentationMode(rootRef);
	const contentKey = `${currentId}:${revealed ? 'a' : 'q'}:${language}:${readingSize}:${finished ? '1' : '0'}:${presentation ? '1' : '0'}`;
	const scrollEdges = useScrollOverflow(cardBodyRef, contentKey);

	useEffect(() => {
		const stored = readDeckProgress(deck.id);
		const timer = window.setTimeout(() => {
			if (stored.shuffled) {
				setIds(shuffle(originalIds));
				setShuffled(true);
			}
			if (stored.currentId && byId.has(stored.currentId)) setCurrentId(stored.currentId);
			if (showViToggle && stored.viMode) setViMode(true);
			if (showViToggle && stored.splitView) setSplitView(true);
			setHydrated(true);
		}, 0);
		return () => window.clearTimeout(timer);
	}, [byId, deck.id, originalIds, showViToggle]);

	useEffect(() => {
		if (!hydrated || !card) return;
		const previous = readDeckProgress(deck.id);
		writeDeckProgress(deck.id, {
			// A review run is a detour: resume the full deck where it was.
			currentId: scope === 'all' ? card.id : previous.currentId,
			shuffled,
			viMode: showViToggle ? viMode : Boolean(previous.viMode),
			splitView: showViToggle ? splitView : Boolean(previous.splitView),
			studiedAt: Date.now(),
		});
	}, [card, deck.id, hydrated, scope, shuffled, showViToggle, splitView, viMode]);

	useEffect(() => {
		const body = cardBodyRef.current;
		if (!body) return;
		const scrollers = [body, ...body.querySelectorAll<HTMLElement>('.recall-split-pane')];
		for (const scroller of scrollers) {
			if (typeof scroller.scrollTo === 'function') scroller.scrollTo({ top: 0, left: 0 });
			else scroller.scrollTop = 0;
		}
	}, [currentId, revealed, splitView, finished]);

	const move = useCallback(
		(direction: -1 | 1) => {
			if (finished) {
				// Back from the summary returns to the last card; forward has nowhere to go.
				if (direction === -1) setFinished(false);
				return;
			}
			if (direction === 1 && currentIndex === ids.length - 1) {
				setFinished(true);
				setRevealed(false);
				return;
			}
			const next = Math.min(Math.max(0, currentIndex + direction), ids.length - 1);
			if (ids[next] && ids[next] !== currentId) {
				recordStudy(false);
				setCurrentId(ids[next]);
				setEnter(direction === 1 ? 'next' : 'prev');
			}
			setRevealed(false);
		},
		[currentId, currentIndex, finished, ids, recordStudy],
	);

	const flip = useCallback(() => {
		if (finished) return;
		recordStudy(!revealed);
		setEnter(null);
		setRevealed((value) => !value);
	}, [finished, recordStudy, revealed]);

	/** Grading only counts once the answer has been seen. */
	const grade = useCallback(
		(remembered: boolean) => {
			if (finished || !revealed || !card) return;
			markCardKnown(deck.id, card.id, remembered);
			move(1);
		},
		[card, deck.id, finished, move, revealed],
	);

	/** Let go of the card: it glides back to the middle, or in with the next card. */
	const releaseDrag = useCallback(() => {
		cardGesture.current.dragging = false;
		const node = cardRef.current;
		if (!node) return;
		delete node.dataset.dragging;
		node.style.removeProperty('--rc-drag-x');
		node.style.removeProperty('--rc-drag-tilt');
	}, []);

	const onCardPointerDown = useCallback((event: ReactPointerEvent<HTMLElement>) => {
		const selected = hasTextSelection();
		const touch = event.pointerType !== 'mouse';
		cardGesture.current = {
			x: event.clientX,
			y: event.clientY,
			skip: selected,
			touch,
			canDrag: touch && !selected,
			dragging: false,
		};
	}, []);

	const onCardPointerMove = useCallback((event: ReactPointerEvent<HTMLElement>) => {
		const gesture = cardGesture.current;
		const dx = event.clientX - gesture.x;
		const dy = event.clientY - gesture.y;
		if (Math.hypot(dx, dy) > CARD_DRAG_PX) gesture.skip = true;
		if (!gesture.canDrag) return;
		if (!gesture.dragging) {
			// Only a clearly sideways move picks the card up; anything else stays a scroll.
			if (Math.abs(dx) < CARD_DRAG_PX) return;
			if (Math.abs(dx) <= Math.abs(dy) * 1.5) {
				gesture.canDrag = false;
				return;
			}
			gesture.dragging = true;
		}
		const node = cardRef.current;
		if (!node) return;
		// Written straight to the element: a re-render per pointer move would stutter.
		node.dataset.dragging = 'true';
		node.style.setProperty('--rc-drag-x', `${dx}px`);
		node.style.setProperty('--rc-drag-tilt', `${Math.max(-3, Math.min(3, dx / 80))}deg`);
	}, []);

	const onCardPointerUp = useCallback(
		(event: ReactPointerEvent<HTMLElement>) => {
			const gesture = cardGesture.current;
			releaseDrag();
			if (hasTextSelection()) {
				gesture.skip = true;
				return;
			}
			const dx = event.clientX - gesture.x;
			const dy = event.clientY - gesture.y;
			// A clear sideways swipe on a touch screen changes card; vertical drags stay scrolls.
			if (gesture.touch && Math.abs(dx) >= CARD_SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) {
				gesture.skip = true;
				move(dx < 0 ? 1 : -1);
			}
		},
		[move, releaseDrag],
	);

	const onCardClick = useCallback(() => {
		if (cardGesture.current.skip || hasTextSelection()) return;
		flip();
	}, [flip]);

	const startRun = useCallback(
		(nextIds: string[], nextScope: Scope, nextShuffled: boolean) => {
			if (!nextIds.length) return;
			if (nextIds[0] !== currentId) recordStudy(false);
			setIds(nextIds);
			setCurrentId(nextIds[0]!);
			setRevealed(false);
			setFinished(false);
			setScope(nextScope);
			setShuffled(nextShuffled);
		},
		[currentId, recordStudy],
	);

	const unknownIds = useMemo(
		() => originalIds.filter((id) => !known.has(id)),
		[known, originalIds],
	);

	const returnPoint = useRef<{ ids: string[]; currentId: string; shuffled: boolean } | null>(null);
	const focusAgain = () => {
		if (scope === 'all' && !finished) returnPoint.current = { ids, currentId, shuffled };

		const marked = originalIds.filter((id) => again.has(id));
		startRun(shuffled ? shuffle(marked) : marked, 'focus', shuffled);
	};
	const toggleShuffle = useCallback(() => {
		const base =
			scope === 'focus'
				? originalIds.filter((id) => again.has(id))
				: scope === 'review'
					? unknownIds
					: originalIds;
		startRun(shuffled ? base : shuffle(base), scope, !shuffled);
	}, [again, originalIds, scope, shuffled, startRun, unknownIds]);

	const reviewUnknown = useCallback(
		() => startRun(shuffled ? shuffle(unknownIds) : unknownIds, 'review', shuffled),
		[shuffled, startRun, unknownIds],
	);

	const studyAll = useCallback(
		(withShuffle: boolean) =>
			startRun(withShuffle ? shuffle(originalIds) : originalIds, 'all', withShuffle),
		[originalIds, startRun],
	);

	const leaveReview = () => {
		const saved = returnPoint.current;
		returnPoint.current = null;
		if (!saved) {
			studyAll(shuffled);
			return;
		}
		startRun(saved.ids, 'all', saved.shuffled);
		setCurrentId(saved.currentId);
	};
	const changeLanguage = useCallback(
		(next: RecallLanguage) => {
			if (next === 'split') {
				if (!splitView) recordStudy(false);
				setSplitView(true);
				return;
			}
			setSplitView(false);
			setViMode(next === 'vi');
		},
		[recordStudy, splitView],
	);

	const resetProgress = useCallback(() => {
		returnPoint.current = null;
		writeDeckProgress(deck.id, { known: [], again: [] });
		if (scope !== 'all') studyAll(shuffled);
	}, [deck.id, scope, shuffled, studyAll]);

	useEffect(() => {
		const onKey = (event: KeyboardEvent) => {
			if (
				event.key === 'Escape' &&
				(presentation || document.fullscreenElement === rootRef.current)
			) {
				event.preventDefault();
				void leavePresentation();
				return;
			}
			if (event.metaKey || event.ctrlKey || event.altKey) return;
			const target = event.target;
			if (
				target instanceof Element &&
				target.closest(
					'a, button, input, textarea, select, summary, [role="button"], [contenteditable="true"]',
				)
			)
				return;
			if (event.key === ' ' || event.key === 'Enter') {
				event.preventDefault();
				flip();
			} else if (event.key === 'ArrowLeft') {
				event.preventDefault();
				move(-1);
			} else if (event.key === 'ArrowRight') {
				event.preventDefault();
				move(1);
			} else if (event.key === '1' && !presentation) {
				grade(false);
			} else if (event.key === '2' && !presentation) {
				grade(true);
			} else if (event.key.toLowerCase() === 'f') {
				event.preventDefault();
				void togglePresentation();
			}
		};
		window.addEventListener('keydown', onKey);
		return () => window.removeEventListener('keydown', onKey);
	}, [flip, grade, leavePresentation, move, presentation, togglePresentation]);

	if (!card) return null;
	const first = currentIndex === 0;
	const last = currentIndex === ids.length - 1;
	const useVi = language === 'vi';
	const questionText = useVi && card.questionVi ? card.questionVi : card.question;
	const answerText = useVi && card.answerVi ? card.answerVi : card.answer;
	const recapText = recallPreviewText(splitView && hasVi ? card.question : questionText);

	const cardKnown = known.has(card.id);
	const showGrades = revealed && !finished && !presentation;
	const meta = [deck.subject, deck.lessonLabel].filter(Boolean).join(' · ');

	return (
		<main
			ref={rootRef}
			data-surface={surface}
			className={`recall-player text-ink ${surface ? '' : 'book-desk'} ${presentation ? 'recall-player-presentation' : ''}`}
			data-reading-size={readingSize}
			data-mode={presentation ? 'presentation' : 'study'}
			data-lang={language}
			role={fallbackPresentation ? 'dialog' : undefined}
			aria-label={fallbackPresentation ? 'Chế độ trình chiếu Active Recall' : undefined}
			aria-modal={fallbackPresentation ? true : undefined}
		>
			<div className={`recall-player-inner ${surface ? '' : 'book-sheet'}`}>
				<header className="recall-bar recall-player-chrome">
					{backHref && backLabel ? (
						<Link href={backHref} className="recall-back" aria-label={`Quay lại: ${backLabel}`}>
							<Icon name="arrow_back" size={20} aria-hidden="true" />
							<span className="recall-back-label">{backLabel}</span>
						</Link>
					) : null}
					<div className="recall-player-titles">
						{meta ? <p className="recall-player-meta">{meta}</p> : null}
						<h1 className="recall-player-title">{deck.title}</h1>
					</div>
					<div className="recall-bar-actions">
						{testHref ? (
							<Link href={testHref} className="recall-test-link">
								<Icon name="quiz" size={18} aria-hidden="true" />
								Làm Test
							</Link>
						) : null}
						<RecallOptionsMenu
							shuffled={shuffled}
							onToggleShuffle={toggleShuffle}
							readingSize={readingSize}
							onReadingSize={writeStoredReadingSize}
							onPresent={() => void togglePresentation()}
							knownCount={known.size}
							againCount={again.size}
							onResetProgress={resetProgress}
							onOpenChange={(open, byOutsideTap) => {
								// A tap that only closes the menu should not also flip the card underneath.
								if (!open && byOutsideTap) cardGesture.current.skip = true;
							}}
						/>
					</div>
				</header>

				<div className="recall-status recall-player-chrome">
					{hasVi ? <RecallLanguageSwitch value={language} onChange={changeLanguage} /> : null}
					{scope !== 'all' ? (
						<button type="button" className="recall-scope-chip" onClick={leaveReview}>
							{scope === 'focus' ? 'Ôn thẻ đã đánh dấu' : 'Đang ôn thẻ chưa nhớ'} ·{' '}
							<span>Học cả bộ</span>
						</button>
					) : null}
					<p className="recall-status-text" aria-live="polite">
						<span>
							Thẻ{' '}
							<span className="recall-count tabular-nums">
								{finished ? ids.length : currentIndex + 1}/{ids.length}
							</span>
						</span>
						{again.size > 0 && (
							<button
								type="button"
								className={trail.again}
								disabled={scope === 'focus' || finished}
								onClick={focusAgain}
								aria-label={
									scope === 'focus' || finished
										? `${again.size} thẻ cần ôn`
										: `Ôn ngay ${again.size} thẻ cần ôn`
								}
							>
								<Icon name="retry" size={14} aria-hidden="true" />
								Cần ôn {again.size}
							</button>
						)}
						<span
							key={'yes' + known.size}
							className="recall-status-known"
							data-empty={known.size === 0 ? 'true' : undefined}
						>
							<Icon name="check" size={14} aria-hidden="true" />
							Đã nhớ{' '}
							<span className="tabular-nums">
								{known.size}/{originalIds.length}
							</span>
						</span>
					</p>
				</div>

				<RecallTrail ids={originalIds} known={known} again={again} />

				<section className="recall-card-shell" aria-live="polite" aria-atomic="true">
					{finished ? (
						<RecallFinishPanel
							total={originalIds.length}
							known={known.size}
							reviewing={scope !== 'all'}
							again={again.size}
							onFocusAgain={focusAgain}
							testHref={testHref}
							onReviewUnknown={reviewUnknown}
							onRestartAll={() => {
								returnPoint.current = null;
								studyAll(true);
							}}
							backHref={backHref}
							backLabel={backLabel}
						/>
					) : (
						<article
							ref={cardRef}
							role="button"
							tabIndex={0}
							aria-label={
								revealed ? 'Thẻ đáp án. Chạm để xem câu hỏi' : 'Thẻ câu hỏi. Chạm để hiện đáp án'
							}
							onPointerDown={onCardPointerDown}
							onPointerMove={onCardPointerMove}
							onPointerUp={onCardPointerUp}
							onPointerCancel={releaseDrag}
							onClick={onCardClick}
							onKeyDown={(event) => {
								if (event.key === ' ' || event.key === 'Enter') {
									event.preventDefault();
									event.stopPropagation();
									flip();
								}
							}}
							className={`recall-card ${revealed ? 'is-revealed' : ''} ${splitView && hasVi ? 'is-split' : ''}`}
							data-side={revealed ? 'answer' : 'question'}
							data-enter={enter ?? undefined}
						>
							<div className="recall-card-head">
								<p className="recall-card-kicker">
									<span aria-hidden="true" className={trail.ribbon}>
										{revealed ? '✓' : '?'}
									</span>
									<span>{revealed ? 'Đáp án' : 'Câu hỏi'}</span>
								</p>
								{cardKnown ? (
									<span className="recall-card-known">
										<Icon name="check" size={14} aria-hidden="true" />
										Đã nhớ
									</span>
								) : again.has(card.id) ? (
									<span className={trail.tag}>Cần ôn</span>
								) : null}
							</div>
							{revealed && recapText ? (
								<div className="recall-card-recap">
									<p className="recall-card-recap-text">
										<span className="sr-only">Câu hỏi: </span>
										{recapText}
									</p>
								</div>
							) : null}
							<div
								className="recall-card-body-wrap"
								data-scroll-top={scrollEdges.top || undefined}
								data-scroll-bottom={scrollEdges.bottom || undefined}
							>
								<div
									className="recall-card-body"
									ref={cardBodyRef}
									onScrollCapture={() => {
										cardGesture.current.skip = true;
										cardGesture.current.canDrag = false;
										if (cardGesture.current.dragging) releaseDrag();
										scrollEdges.sync();
									}}
								>
									<div
										key={`${card.id}-${revealed ? 'a' : 'q'}-${language}`}
										className="recall-card-content"
									>
										{splitView && hasVi ? (
											<div className="recall-split">
												<RecallSplitPane
													label="EN"
													html={revealed ? card.answer : card.question}
													emptyLabel="Không có nội dung"
													structured={revealed}
												/>
												<RecallSplitPane
													label="VI"
													html={revealed ? card.answerVi : card.questionVi}
													emptyLabel="Chưa có bản tiếng Việt"
													structured={revealed}
												/>
											</div>
										) : (
											<RecallText structured={revealed}>
												{revealed ? answerText : questionText}
											</RecallText>
										)}
									</div>
								</div>
								{scrollEdges.bottom && !presentation ? (
									<span className="recall-scroll-hint" aria-hidden="true">
										<Icon name="expand_more" size={15} />
										Cuộn xem tiếp
									</span>
								) : null}
							</div>
							{!revealed ? (
								<p className="recall-card-cue recall-player-chrome" aria-hidden="true">
									Tự trả lời trong đầu, rồi chạm để lật
								</p>
							) : null}
						</article>
					)}
				</section>

				<nav
					className="recall-controls"
					data-grading={showGrades || undefined}
					aria-label={presentation ? 'Điều khiển trình chiếu' : 'Điều hướng thẻ'}
				>
					<button
						type="button"
						className="recall-nav-button recall-nav-step"
						aria-label="Thẻ trước"
						title="Thẻ trước (←)"
						onClick={() => move(-1)}
						disabled={first && !finished}
					>
						<Icon name="arrow_back" size={20} aria-hidden="true" />
					</button>
					{finished ? null : showGrades ? (
						<>
							<button
								type="button"
								className="recall-grade-button is-again"
								onClick={() => grade(false)}
							>
								<Icon name="retry" size={18} aria-hidden="true" />
								Chưa nhớ
								<kbd aria-hidden="true">1</kbd>
							</button>
							<button
								type="button"
								className="recall-grade-button is-known"
								onClick={() => grade(true)}
							>
								<Icon name="check" size={18} aria-hidden="true" />
								Đã nhớ
								<kbd aria-hidden="true">2</kbd>
							</button>
						</>
					) : (
						<>
							<button
								type="button"
								className={revealed ? 'recall-nav-button' : 'recall-reveal-button'}
								onClick={flip}
							>
								{revealed ? 'Xem câu hỏi' : 'Hiện đáp án'}
								<kbd aria-hidden="true">Space</kbd>
							</button>
							<button
								type="button"
								className="recall-nav-button recall-nav-step"
								aria-label={last ? 'Hoàn thành' : 'Thẻ tiếp theo'}
								title={last ? 'Hoàn thành' : 'Thẻ tiếp theo (→)'}
								onClick={() => move(1)}
							>
								<Icon name={last ? 'check' : 'arrow_forward'} size={20} aria-hidden="true" />
							</button>
						</>
					)}
					{presentation ? (
						<button
							type="button"
							className="recall-nav-button recall-nav-button-exit"
							onClick={() => void leavePresentation()}
						>
							Thoát
						</button>
					) : null}
				</nav>
			</div>
		</main>
	);
}
