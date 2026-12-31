'use client';

import { useId, type FormEvent, type Ref } from 'react';

import { Icon } from '@/components/ui/Icon';

import { MODE_LABELS } from '../domain/labels';
import { NOTE_MAX, PLACE_MAX, type Span } from '../domain/rules';
import { dayKey, dayLabel, durationLabel, minutesBetween, rangeLabel } from '../domain/time';
import { BOOKING_MODES, type BookingMode } from '../types';
import styles from './booking.module.css';
import Lines from './Lines';

export interface Draft {
	mode: BookingMode;
	suggestedPlace: string;
	note: string;
}

const MODE_HINTS: Record<BookingMode, string> = {
	ONLINE: 'Tôi gửi link họp khi xác nhận',
	IN_PERSON: 'Bạn có thể gợi ý chỗ gặp',
};

export default function ReviewForm({
	email,
	choice,
	draft,
	busy,
	problem,
	headingRef,
	onDraft,
	onBack,
	onSwitchAccount,
	onSend,
}: {
	email: string;
	choice: Span;
	draft: Draft;
	busy: boolean;
	problem: string | null;
	headingRef: Ref<HTMLHeadingElement>;
	onDraft: (draft: Draft) => void;
	onBack: () => void;
	onSwitchAccount: () => void;
	onSend: () => void;
}) {
	const id = useId();
	const send = (event: FormEvent) => {
		event.preventDefault();
		if (!busy) onSend();
	};
	return (
		<form onSubmit={send} className={styles.review}>
			<button type="button" className={styles.back} onClick={onBack} disabled={busy}>
				<Icon name="arrow_back" size={18} />
				<span>Chọn giờ khác</span>
			</button>
			<h2 ref={headingRef} tabIndex={-1} className={styles.heading}>
				Kiểm tra yêu cầu
			</h2>
			<p className={styles.account}>
				<span>{email}</span>
				<button
					type="button"
					className={styles.quietLink}
					onClick={onSwitchAccount}
					disabled={busy}
				>
					Đổi tài khoản
				</button>
			</p>
			<Lines
				rows={[
					['Ngày', dayLabel(dayKey(choice.start), { year: true })],
					['Giờ Việt Nam', rangeLabel(choice.start, choice.end)],
					['Thời lượng', durationLabel(minutesBetween(choice.start, choice.end))],
				]}
			/>

			<fieldset className={styles.modes} disabled={busy}>
				<legend className={styles.question}>Bạn muốn gặp thế nào?</legend>
				{BOOKING_MODES.map((mode) => (
					<label key={mode} className={styles.mode}>
						<input
							type="radio"
							name={`${id}-mode`}
							value={mode}
							checked={draft.mode === mode}
							onChange={() => onDraft({ ...draft, mode })}
						/>
						<span>
							<b>{MODE_LABELS[mode]}</b>
							<small>{MODE_HINTS[mode]}</small>
						</span>
					</label>
				))}
			</fieldset>
			{draft.mode === 'IN_PERSON' ? (
				<div className={styles.fieldBlock}>
					<label htmlFor={`${id}-place`} className={styles.question}>
						Chỗ gặp bạn gợi ý <span>(không bắt buộc)</span>
					</label>
					<input
						id={`${id}-place`}
						className="book-field"
						value={draft.suggestedPlace}
						maxLength={PLACE_MAX}
						disabled={busy}
						autoComplete="off"
						placeholder="Ví dụ: quán cà phê gần trường"
						onChange={(event) => onDraft({ ...draft, suggestedPlace: event.target.value })}
					/>
				</div>
			) : null}
			<div className={styles.fieldBlock}>
				<label htmlFor={`${id}-note`} className={styles.question}>
					Bạn muốn trao đổi điều gì? <span>(không bắt buộc)</span>
				</label>
				<textarea
					id={`${id}-note`}
					className={`book-field ${styles.note}`}
					rows={3}
					value={draft.note}
					maxLength={NOTE_MAX}
					disabled={busy}
					aria-describedby={`${id}-count`}
					placeholder="Một câu hỏi hoặc vài dòng để tôi chuẩn bị…"
					onChange={(event) => onDraft({ ...draft, note: event.target.value })}
				/>
				<p id={`${id}-count`} className="book-hint">
					{draft.note.length}/{NOTE_MAX} ký tự
				</p>
			</div>

			{problem ? (
				<p role="alert" className="book-notice">
					{problem}
				</p>
			) : null}
			<button type="submit" className={`book-button ${styles.wide}`} disabled={busy}>
				{busy ? 'Đang gửi…' : 'Gửi yêu cầu đặt lịch'}
			</button>
			<p className={styles.caption}>Lịch chỉ chắc chắn khi tôi xác nhận qua email.</p>
		</form>
	);
}
