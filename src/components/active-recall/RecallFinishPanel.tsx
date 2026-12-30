'use client';

import trail from './recallTrail.module.css';
import Link from 'next/link';

import { Icon } from '@/components/ui/Icon';

/**
 * Shown in place of the card once the learner moves past the last card. The
 * next step depends on the result: cards still to learn come first, a fully
 * known deck points to the test.
 */
export default function RecallFinishPanel({
	total,
	known,
	again,
	onFocusAgain,
	reviewing,
	testHref,
	onReviewUnknown,
	onRestartAll,
	backHref,
	backLabel,
}: {
	/** Cards in the whole deck. */
	total: number;
	/** Cards in the deck marked known on this device. */
	known: number;
	again: number;
	onFocusAgain: () => void;
	/** The run that just ended covered only the cards not yet known. */
	reviewing: boolean;
	testHref?: string;
	onReviewUnknown: () => void;
	onRestartAll: () => void;
	backHref?: string;
	backLabel?: string;
}) {
	const left = Math.max(0, total - known);
	const percent = known === total ? 100 : Math.min(99, Math.round((known / total) * 100));
	const allKnown = left === 0;
	const title = allKnown
		? 'Bạn đã nhớ cả bộ thẻ.'
		: known === 0
			? 'Kết thúc lượt ôn.'
			: `Bạn đã nhớ ${known}/${total} thẻ.`;
	const ungraded = left - again;
	const copy = allKnown
		? testHref
			? 'Thử làm Test với thứ tự ngẫu nhiên để kiểm tra lại trí nhớ.'
			: 'Hãy quay lại sau để thử nhớ mà không nhìn đáp án.'
		: again
			? ungraded
				? `Bạn có thể ôn riêng ${again} thẻ đã đánh dấu hoặc ôn cả ${left} thẻ còn lại.`
				: `Bạn đã tự chấm cả bộ. Hãy thử lại ${again} thẻ cần ôn.`
			: known === 0
				? 'Sau khi lật thẻ, chọn Đã nhớ hoặc Chưa nhớ để theo dõi tiến độ.'
				: `Còn ${ungraded} thẻ chưa chấm. Hãy tự trả lời trước khi lật thẻ.`;

	return (
		<section className="recall-finish" aria-labelledby="recall-finish-title">
			<div className={trail.result}>
				<div>
					<p className="recall-card-kicker">
						{known === 0 ? 'Tự đánh giá' : reviewing ? 'Hết lượt ôn' : 'Hoàn thành'}
					</p>
					<h2 id="recall-finish-title" className="recall-finish-title">
						{title}
					</h2>
				</div>
				{known > 0 && (
					<span className={trail.seal} data-complete={allKnown || undefined} aria-hidden="true">
						{percent || '<1'}%
					</span>
				)}
			</div>
			<div
				className="sr-only"
				role="meter"
				aria-label="Thẻ đã nhớ"
				aria-valuemin={0}
				aria-valuemax={total}
				aria-valuenow={known}
				aria-valuetext={`${known}/${total} thẻ đã nhớ`}
			/>
			<dl className={trail.breakdown}>
				<div>
					<dt>Đã nhớ</dt>
					<dd>{known}</dd>
				</div>
				<div>
					<dt>Cần ôn</dt>
					<dd>{again}</dd>
				</div>
				<div>
					<dt>Chưa chấm</dt>
					<dd>{ungraded}</dd>
				</div>
			</dl>
			<p className="recall-finish-copy">{copy}</p>
			<div className="recall-finish-actions">
				{again > 0 && ungraded > 0 && (
					<button type="button" className="recall-reveal-button" onClick={onFocusAgain}>
						Ôn riêng {again} thẻ đã đánh dấu
					</button>
				)}
				{!allKnown && (known > 0 || again > 0) ? (
					<button
						type="button"
						className={again && ungraded ? 'recall-nav-button' : 'recall-reveal-button'}
						onClick={onReviewUnknown}
					>
						<Icon name="retry" size={18} aria-hidden="true" />
						Ôn {left} thẻ chưa nhớ
					</button>
				) : null}
				{testHref ? (
					<Link
						href={testHref}
						className={
							allKnown || known + again === 0
								? 'recall-reveal-button recall-finish-test'
								: 'recall-nav-button recall-finish-test'
						}
					>
						<Icon name="quiz" size={18} aria-hidden="true" />
						Làm Test
					</Link>
				) : null}
				<button type="button" className={trail.restart} onClick={onRestartAll}>
					<Icon name="shuffle" size={18} aria-hidden="true" />
					Xáo và học lại cả bộ
				</button>
			</div>
			{backHref && backLabel ? (
				<Link href={backHref} className="recall-finish-link">
					<span aria-hidden="true">←</span> {backLabel}
				</Link>
			) : null}
		</section>
	);
}
