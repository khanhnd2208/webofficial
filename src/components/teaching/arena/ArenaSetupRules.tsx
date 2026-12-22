'use client';

import {
	LEARNING_EXPERIENCE_NAME,
	LEARNING_EXPERIENCE_SHORT_NAME,
} from '@/features/teaching/domain/learningExperience';
import type { ArenaGroupFilter } from '@/features/teaching/domain/recallArena';
import type { RecallArenaPlayer } from '@/features/teaching/types';

import { callablePlayers, type ArenaConfig } from './arenaGame';
import styles from './arena.module.css';
import setup from './arenaSetup.module.css';

const RULES: Array<{ id: ArenaGroupFilter; label: string; hint: string }> = [
	{
		id: 'CHALLENGE',
		label: LEARNING_EXPERIENCE_NAME.CHALLENGE,
		hint: 'Mặc định. Gọi cả các bạn chưa chọn phong cách học; Prince/Princess không bị gọi.',
	},
	{ id: 'ALL', label: 'Cả lớp', hint: 'Gọi mọi bạn trong trận, kể cả Prince/Princess.' },
	{
		id: 'SUPPORT',
		label: `Chỉ ${LEARNING_EXPERIENCE_SHORT_NAME.SUPPORT}`,
		hint: 'Chỉ gọi các bạn Prince/Princess.',
	},
];

/**
 * Step 3: who the monster may call. The floor always shows everyone in the
 * game, so the class cannot tell the groups apart; each student answers at
 * most once per phiên, and a question already passed is not asked again.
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

	return (
		<div className={setup.section}>
			<fieldset className={setup.rules}>
				<legend className={setup.total}>Gọi ai trả lời</legend>
				{RULES.map((rule) => {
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
								{left}/{group.length} chưa gọi
							</span>
						</label>
					);
				})}
			</fieldset>
			{noGroup > 0 ? (
				<p className={styles.setupHint}>
					{noGroup} bạn chưa chọn phong cách học được tính như {LEARNING_EXPERIENCE_NAME.CHALLENGE}.
				</p>
			) : null}
			<ul className={setup.ruleNotes}>
				<li>
					Mỗi bạn chỉ bị gọi một lần trong phiên; bạn đã trả lời có dấu ✓ trên đầu và không bị gọi
					lại cho tới khi kết thúc phiên.
				</li>
				<li>Câu hỏi đã có người trả lời đạt sẽ không xuất hiện lại.</li>
				<li>
					Khi một bạn chưa đạt, bạn khác (kể cả bạn đã trả lời) có thể giơ tay trả lời thay để được
					thưởng CP; Gift của bạn chưa đạt vẫn giữ nguyên. Trả lời thay không tính là đã bị gọi.
				</li>
				<li>
					Bạn {LEARNING_EXPERIENCE_NAME.CHALLENGE} có 30 giây suy nghĩ; hết giờ giảng viên vẫn là
					người chấm.
				</li>
				<li>Luật gọi trở về mặc định vào ngày hôm sau.</li>
				<li>Trên sàn vẫn hiện cả lớp, kể cả khi chỉ gọi một nhóm.</li>
				<li>Nhân vật được chia ngẫu nhiên và đều cho mọi bạn.</li>
			</ul>
		</div>
	);
}
