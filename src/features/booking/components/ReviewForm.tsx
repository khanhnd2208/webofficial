'use client';

import { useId, type FormEvent, type Ref } from 'react';

import { Icon } from '@/components/ui/Icon';

import { NOTE_MAX, PLACE_MAX, type Span } from '../domain/rules';
import { BOOKING_MODES, type BookingMode } from '../types';
import styles from './booking.module.css';
import { MODE_ICONS, MODE_NAMES } from './modes';
import When from './When';

export interface Draft {
	mode: BookingMode;
	suggestedPlace: string;
	note: string;
}

/** The counter appears only when the limit is near enough to matter. */
const COUNT_FROM = NOTE_MAX * 0.75;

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
	const counted = draft.note.length >= COUNT_FROM;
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
			<When startAt={choice.start} endAt={choice.end} headingRef={headingRef} />

			<fieldset className={styles.modes} disabled={busy}>
				<legend className="sr-only">Cách gặp</legend>
				{BOOKING_MODES.map((mode) => (
					<label key={mode} className={styles.mode}>
						<input
							type="radio"
							name={`${id}-mode`}
							value={mode}
							checked={draft.mode === mode}
							onChange={() => onDraft({ ...draft, mode })}
						/>
						<Icon name={MODE_ICONS[mode]} size={20} />
						{MODE_NAMES[mode]}
					</label>
				))}
			</fieldset>
			{draft.mode === 'IN_PERSON' ? (
				<div className={styles.fieldBlock}>
					<label htmlFor={`${id}-place`} className={styles.question}>
						Gặp ở đâu?
					</label>
					<input
						id={`${id}-place`}
						className="book-field"
						value={draft.suggestedPlace}
						maxLength={PLACE_MAX}
						disabled={busy}
						autoComplete="off"
						placeholder="Để trống nếu chưa biết"
						onChange={(event) => onDraft({ ...draft, suggestedPlace: event.target.value })}
					/>
				</div>
			) : null}
			<div className={styles.fieldBlock}>
				<label htmlFor={`${id}-note`} className={styles.question}>
					Bạn muốn trao đổi điều gì?
				</label>
				<textarea
					id={`${id}-note`}
					className={`book-field ${styles.note}`}
					rows={2}
					value={draft.note}
					maxLength={NOTE_MAX}
					disabled={busy}
					aria-describedby={counted ? `${id}-count` : undefined}
					placeholder="Không bắt buộc"
					onChange={(event) => onDraft({ ...draft, note: event.target.value })}
				/>
				{counted ? (
					<p id={`${id}-count`} className="book-hint">
						{draft.note.length}/{NOTE_MAX}
					</p>
				) : null}
			</div>

			{problem ? (
				<p role="alert" className="book-notice">
					{problem}
				</p>
			) : null}
			<button type="submit" className={`book-button ${styles.wide}`} disabled={busy}>
				{busy ? 'Đang gửi…' : 'Gửi yêu cầu'}
			</button>
			<p className={styles.account}>
				<span>{email}</span>
				<button
					type="button"
					className={styles.quietLink}
					onClick={onSwitchAccount}
					disabled={busy}
					aria-label="Đổi tài khoản"
				>
					Đổi
				</button>
			</p>
		</form>
	);
}
