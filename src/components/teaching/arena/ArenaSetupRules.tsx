'use client';

import {
	LEARNING_EXPERIENCE_NAME,
	LEARNING_EXPERIENCE_SHORT_NAME,
} from '@/features/teaching/domain/learningExperience';
import {
	DEFAULT_ARENA_GROUP_FILTER,
	type ArenaGroupFilter,
} from '@/features/teaching/domain/recallArena';
import type { RecallArenaPlayer } from '@/features/teaching/types';

import { callablePlayers, type ArenaConfig } from './arenaGame';
import styles from './arena.module.css';
import setup from './arenaSetup.module.css';

/**
 * Who the monster may call. The floor always shows everyone in the game, so
 * the class cannot tell the groups apart. How a phiên works beyond this
 * choice is told in "Cách chơi", not here.
 */
export function ArenaSetupRules({
	config,
	roster,
	answered,
	onChange,
}: {
	config: ArenaConfig;
	roster: RecallArenaPlayer[];
	/** Students who already answered in this phiên. */
	answered: ReadonlySet<string>;
	onChange: (next: ArenaConfig) => void;
}) {
	const noGroup = roster.filter((player) => !player.group).length;
	const rules: Array<{ id: ArenaGroupFilter; label: string; hint: string }> = [
		{
			id: 'CHALLENGE',
			label: LEARNING_EXPERIENCE_NAME.CHALLENGE,
			hint: noGroup ? `Mặc định. Gồm cả ${noGroup} bạn chưa chọn phong cách học.` : 'Mặc định.',
		},
		{ id: 'ALL', label: 'Cả lớp', hint: 'Mọi bạn trong trận, kể cả Prince/Princess.' },
		{
			id: 'SUPPORT',
			label: `Chỉ ${LEARNING_EXPERIENCE_SHORT_NAME.SUPPORT}`,
			hint: 'Các bạn còn lại không bị gọi.',
		},
	];

	return (
		<fieldset className={`${setup.section} ${setup.rules}`}>
			<legend className={setup.sectionTitle}>Gọi ai trả lời</legend>
			{rules.map((rule) => {
				const group = callablePlayers(roster, rule.id);
				const left = group.filter((player) => !answered.has(player.enrollmentId)).length;
				return (
					<label
						key={rule.id}
						className={setup.rule}
						data-checked={config.filter === rule.id || undefined}
					>
						<input
							type="radio"
							name="arena-call-rule"
							value={rule.id}
							checked={config.filter === rule.id}
							onChange={() => onChange({ ...config, filter: rule.id })}
						/>
						<span className={setup.ruleText}>
							<strong>{rule.label}</strong>
							<span className={styles.setupHint}>{rule.hint}</span>
						</span>
						<span className={setup.ruleCount}>
							{left < group.length ? `còn ${left}/${group.length}` : `${group.length} bạn`}
						</span>
					</label>
				);
			})}
			{config.filter === DEFAULT_ARENA_GROUP_FILTER ? null : (
				<p className={styles.setupHint}>Chỉ áp dụng hôm nay, ngày mai tự về mặc định.</p>
			)}
		</fieldset>
	);
}
