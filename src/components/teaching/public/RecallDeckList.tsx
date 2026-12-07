'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';

import RecallLetters from '@/components/active-recall/RecallLetters';
import { Icon } from '@/components/ui/Icon';
import { routes } from '@/config/routes';
import { parseDeckHeading } from '@/features/active-recall/deckHeading';
import type { PublicRecallLetter } from '@/features/active-recall/letters/types';
import type { PublicRecallDeckListItem } from '@/features/teaching/types';

/** Deck ids this browser has opened before; the player saves its place per deck. */
function readStartedDecks(decks: PublicRecallDeckListItem[]): string {
	try {
		return decks
			.filter((deck) => window.localStorage.getItem(`active-recall:${deck.id}`))
			.map((deck) => deck.id)
			.join(' ');
	} catch {
		return '';
	}
}

export function RecallDeckList({
	slug,
	decks,
	caseStudyCount = 0,
	letters = [],
}: {
	slug: string;
	decks: PublicRecallDeckListItem[];
	/** Case Study entry under the last lesson; hidden at 0. */
	caseStudyCount?: number;
	/** Lecturer letters; the envelope sits above the list when there are any. */
	letters?: PublicRecallLetter[];
}) {
	const started = useSyncExternalStore(
		() => () => {},
		() => readStartedDecks(decks),
		() => '',
	);
	const startedIds = new Set(started.split(' ').filter(Boolean));
	const totalCards = decks.reduce((sum, deck) => sum + deck.cardCount, 0);

	return (
		<div
			id="public-panel-recall"
			role="tabpanel"
			aria-labelledby="public-tab-recall"
			className="public-notes-panel recall-board"
		>
			{letters.length ? (
				<div className="recall-board-letters">
					<p>Giảng viên có thư gửi lớp mình.</p>
					<RecallLetters letters={letters} classSlug={slug} />
				</div>
			) : null}

			{decks.length ? (
				<>
					<Link href={routes.teachingPublicRecallTest(slug)} className="recall-board-test">
				<span className="min-w-0">
					<span className="recall-board-test-title">Test yourself</span>
					<span className="recall-board-test-text">
						Chọn các bài muốn ôn, trả lời câu hỏi ngẫu nhiên và xem mình nhớ đến đâu.
					</span>
				</span>
				<span className="recall-board-test-action">Bắt đầu</span>
			</Link>

			<div className="recall-board-label">
				<h3>Thẻ ghi nhớ theo bài</h3>
				<span className="mc-num">
					{decks.length} bài · {totalCards} thẻ
				</span>
			</div>
			<ol className="recall-board-list">
				{decks.map((deck) => {
					const heading = parseDeckHeading(deck.title, deck.lessonLabel);
					const inProgress = startedIds.has(deck.id);
					return (
						<li key={deck.id}>
							<Link
								href={routes.teachingPublicRecallDeck(slug, deck.slug)}
								className="recall-board-row"
							>
								<span className="recall-board-num mc-num" aria-hidden="true">
									{heading.number ?? <Icon name="layers" size={16} />}
								</span>
								<span className="min-w-0">
									<span className="recall-board-title">
										{heading.number ? <span className="sr-only">Bài {heading.number}: </span> : null}
										{heading.title}
									</span>
									<span className="recall-board-meta mc-num">
										{deck.cardCount} thẻ
										{inProgress ? <span className="recall-board-progress"> · Đang ôn</span> : null}
									</span>
								</span>
								<span aria-hidden="true" className="recall-board-chevron">
									›
								</span>
							</Link>
						</li>
					);
				})}
			</ol>
				</>
			) : null}

			{caseStudyCount > 0 ? (
				<>
					<div className="recall-board-label">
						<h3>Vận dụng</h3>
					</div>
					<Link href={routes.teachingPublicCaseStudy(slug)} className="recall-board-test mt-3">
						<span className="min-w-0">
							<span className="recall-board-test-title">Case Study</span>
							<span className="recall-board-test-text">
								Đọc tình huống, tự viết câu trả lời rồi so với đáp án mẫu.
							</span>
						</span>
						<span className="recall-board-test-action">Giải case</span>
					</Link>
				</>
			) : null}
		</div>
	);
}
