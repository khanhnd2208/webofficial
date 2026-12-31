'use client';

import { useState } from 'react';

import { McIcon } from '@/components/workspace/ui';
import type { RecallArenaPlayer } from '@/features/teaching/types';

import { ArenaCallPicker } from './ArenaCallPicker';
import { ArenaRoll } from './ArenaRoll';
import type { ArenaCharacter } from './arenaCharacters';
import styles from './arena.module.css';

/**
 * The lecturer's one next step, always lit when there is one: catch a
 * student, skip the hunt, or open the summary once everyone has answered.
 */
export function ArenaActionBar({
	room,
	heroOf,
	phase,
	canHunt,
	callable,
	groupSize,
	questionsLabel,
	onHunt,
	onSkipHunt,
	onCall,
	onSummary,
	onSettings,
}: {
	room: RecallArenaPlayer[];
	heroOf: (player: RecallArenaPlayer) => ArenaCharacter;
	phase: string;
	canHunt: boolean;
	/** Students still to be called, in roster order. */
	callable: RecallArenaPlayer[];
	/** Everyone the call rule allows, answered or not. */
	groupSize: number;
	/** How many questions are left, in words. */
	questionsLabel: string;
	onHunt: () => void;
	onSkipHunt: () => void;
	onCall: (enrollmentId: string) => void;
	onSummary: () => void;
	onSettings: () => void;
}) {
	const [choosing, setChoosing] = useState(false);
	const hunting = phase === 'hunting';
	const allAnswered = groupSize > 0 && callable.length === 0;
	const pickerOpen = choosing && canHunt;

	return (
		<div className={styles.actionBar}>
			<div className={styles.actionSide}>
				{callable.length > 0 ? (
					<>
						<button
							type="button"
							className={styles.callButton}
							disabled={!canHunt}
							aria-expanded={pickerOpen}
							onClick={() => setChoosing((open) => !open)}
						>
							<McIcon name="search" size={18} />
							Gọi chỉ định
						</button>
						{pickerOpen ? (
							<ArenaCallPicker
								label="Gọi đúng một bạn"
								candidates={callable}
								side="left"
								onPick={(id) => {
									setChoosing(false);
									onCall(id);
								}}
								onClose={() => setChoosing(false)}
							/>
						) : null}
					</>
				) : null}
				{phase === 'idle' && !pickerOpen && room.length > 0 && (
					<ArenaRoll players={room} heroOf={heroOf} />
				)}
			</div>
			{hunting ? (
				<button
					type="button"
					className={styles.catchButton}
					data-quiet
					onClick={onSkipHunt}
					title="Bỏ qua đoạn boss đi tìm"
				>
					Bỏ qua <kbd>Space</kbd>
				</button>
			) : allAnswered ? (
				<button
					type="button"
					className={styles.catchButton}
					data-ready={phase === 'idle' || undefined}
					disabled={phase !== 'idle'}
					onClick={onSummary}
				>
					Xem tổng kết
				</button>
			) : (
				<button
					type="button"
					className={styles.catchButton}
					data-ready={canHunt || undefined}
					disabled={!canHunt}
					onClick={() => {
						setChoosing(false);
						onHunt();
					}}
					title="Boss gọi ngẫu nhiên một bạn"
				>
					Bắt! <kbd>Space</kbd>
				</button>
			)}
			<p className={styles.actionNote}>
				{groupSize === 0 ? (
					<>
						Chưa có ai để gọi.{' '}
						<button type="button" className={styles.linkButton} onClick={onSettings}>
							Mở cài đặt
						</button>
					</>
				) : allAnswered ? (
					<strong>Đã gọi hết {groupSize} bạn</strong>
				) : (
					<>
						<strong>Còn {callable.length} bạn</strong>
						<span>{questionsLabel}</span>
					</>
				)}
			</p>
		</div>
	);
}
