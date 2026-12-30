import { Icon } from '@/components/ui/Icon';
import RecallLanguageSwitch, { type RecallLanguage } from './RecallLanguageSwitch';
import trail from './recallTrail.module.css';

type Props = {
	language: RecallLanguage;
	hasVi: boolean;
	changeLanguage: (language: RecallLanguage) => void;
	reviewing: boolean;
	focusing: boolean;
	finished: boolean;
	leaveReview: () => void;
	focusAgain: () => void;
	position: number;
	count: number;
	total: number;
	known: number;
	again: number;
};

export function RecallStudyStatus({
	language,
	hasVi,
	changeLanguage,
	reviewing,
	focusing,
	finished,
	leaveReview,
	focusAgain,
	position,
	count,
	total,
	known,
	again,
}: Props) {
	return (
		<div className="recall-status recall-player-chrome">
			{!finished && hasVi ? (
				<RecallLanguageSwitch value={language} onChange={changeLanguage} />
			) : null}
			{reviewing ? (
				<button type="button" className="recall-scope-chip" onClick={leaveReview}>
					{focusing ? 'Ôn thẻ đã đánh dấu' : 'Đang ôn thẻ chưa nhớ'} · <span>Học cả bộ</span>
				</button>
			) : null}
			<p hidden={finished} className="recall-status-text" aria-live="polite">
				<span>
					Thẻ{' '}
					<span className="recall-count tabular-nums">
						{finished ? count : position}/{count}
					</span>
				</span>
				{again > 0 && (
					<button
						type="button"
						className={trail.again}
						disabled={focusing || finished}
						onClick={focusAgain}
						aria-label={
							focusing || finished ? `${again} thẻ cần ôn` : `Ôn ngay ${again} thẻ cần ôn`
						}
					>
						<Icon name="retry" size={14} aria-hidden="true" />
						Cần ôn {again}
					</button>
				)}
				<span
					key={'yes' + known}
					className="recall-status-known"
					data-empty={known === 0 ? 'true' : undefined}
				>
					<Icon name="check" size={14} aria-hidden="true" />
					Đã nhớ{' '}
					<span className="tabular-nums">
						{known}/{total}
					</span>
				</span>
			</p>
		</div>
	);
}
