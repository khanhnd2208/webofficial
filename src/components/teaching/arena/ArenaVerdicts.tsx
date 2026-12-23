'use client';

import { McIcon } from '@/components/workspace/ui';
import { ARENA_AWARD_LEVELS, type ArenaAwardLevel } from '@/features/teaching/domain/recallArena';

import styles from './arenaCaught.module.css';

/** The key that presses a button, shown on the button itself. */
export function ArenaKey({ children }: { children: string }) {
	return (
		<kbd className={styles.key} aria-hidden="true">
			{children}
		</kbd>
	);
}

/** The three CP levels of a correct answer, keys 1–3. */
export function ArenaPassLevels({
	disabled,
	onPass,
}: {
	disabled: boolean;
	onPass: (level: ArenaAwardLevel) => void;
}) {
	return (
		<div className={styles.passGroup} role="group" aria-label="Đạt, chọn mức CP">
			<span className={styles.passLabel}>Đạt</span>
			{ARENA_AWARD_LEVELS.map((level, index) => (
				<button
					key={level}
					type="button"
					className={styles.passButton}
					disabled={disabled}
					onClick={() => onPass(level)}
					data-arena-key={String(index + 1)}
					aria-label={`Đạt +${level}`}
				>
					<span className={styles.verdictText}>
						<strong>+{String(level).replace('.', ',')}</strong>
						<small>CP</small>
					</span>
					<ArenaKey>{String(index + 1)}</ArenaKey>
				</button>
			))}
		</div>
	);
}

/**
 * The lecturer's grade: one row, one click. Each button says what the student
 * gets. The question looks after itself (a pass retires it, a miss brings it
 * back later); the switch at the end keeps a passed question in play.
 */
export function ArenaVerdicts({
	manual,
	saving,
	cpReady,
	keep,
	onKeep,
	onPass,
	onBarePass,
	onFail,
}: {
	manual: boolean;
	saving: boolean;
	/** False while the student's CP session is closed or opening. */
	cpReady: boolean;
	/** Ask this question again later even after a pass; null without a question card. */
	keep: boolean | null;
	onKeep: (keep: boolean) => void;
	onPass: (level: ArenaAwardLevel) => void;
	onBarePass: () => void;
	onFail: () => void;
}) {
	return (
		<div className={styles.verdicts} role="group" aria-label="Chấm điểm">
			{manual ? (
				<button
					type="button"
					className={styles.passButton}
					disabled={saving}
					onClick={() => onPass(1)}
					data-arena-key="1"
					aria-label="Đạt"
				>
					<span className={styles.verdictText}>
						<strong>Đạt</strong>
						<small>Không ghi điểm</small>
					</span>
					<ArenaKey>1</ArenaKey>
				</button>
			) : (
				<>
					<ArenaPassLevels disabled={saving || !cpReady} onPass={onPass} />
					<button
						type="button"
						className={styles.barePassButton}
						disabled={saving}
						onClick={onBarePass}
						title="Tính là đã trả lời, không cộng CP, không thêm Gift"
						data-arena-key="4"
						aria-label="Không điểm"
					>
						<span className={styles.verdictText}>
							<strong>Không điểm</strong>
							<small>CP giữ nguyên</small>
						</span>
						<ArenaKey>4</ArenaKey>
					</button>
					<button
						type="button"
						className={styles.failButton}
						disabled={saving}
						onClick={onFail}
						data-arena-key="0"
						aria-label="Chưa đạt, +1 Gift"
					>
						<span className={styles.verdictText}>
							<strong>Chưa đạt</strong>
							<small>+1 Gift</small>
						</span>
						<ArenaKey>0</ArenaKey>
					</button>
				</>
			)}
			{keep === null ? null : (
				<ArenaKeepSwitch
					checked={keep}
					disabled={saving}
					onChange={onKeep}
					title="Bình thường, câu trả lời đạt sẽ không hỏi lại trong phiên này"
				/>
			)}
		</div>
	);
}

/** "Ask this question again": before a pass, or after a miss to retire it instead. */
export function ArenaKeepSwitch({
	checked,
	disabled = false,
	title,
	onChange,
}: {
	checked: boolean;
	disabled?: boolean;
	title?: string;
	onChange: (checked: boolean) => void;
}) {
	return (
		<button
			type="button"
			role="switch"
			aria-checked={checked}
			className={styles.keepSwitch}
			disabled={disabled}
			title={title}
			onClick={() => onChange(!checked)}
			data-arena-key="g"
		>
			<McIcon name={checked ? 'event_repeat' : 'visibility_off'} size={16} />
			Hỏi lại câu này sau
			<ArenaKey>G</ArenaKey>
		</button>
	);
}
