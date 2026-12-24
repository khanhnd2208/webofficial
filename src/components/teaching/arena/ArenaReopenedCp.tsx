'use client';

import { McIcon } from '@/components/workspace/ui';
import type { RecallArenaData, TeachingSessionRecord } from '@/features/teaching/types';

import styles from './arena.module.css';
import { arenaClassLabel } from './arenaGame';
import summary from './arenaSummary.module.css';

/**
 * Weeks that were finalized and had to be reopened for grading. Their CP counts for nobody in
 * the class until they are finalized again, so the summary asks for it before the lecturer leaves.
 */
export function ArenaReopenedCp({
	data,
	sessions,
	busyId,
	saving,
	onFinalize,
}: {
	data: RecallArenaData;
	sessions: readonly TeachingSessionRecord[];
	busyId: string | null;
	/** Turns still on their way to the server: finalizing now would refuse their CP. */
	saving: boolean;
	onFinalize: (sessionId: string) => void;
}) {
	return sessions.map((session) => {
		const week = `CP tuần ${session.weekNumber}`;
		return (
			<p key={session.id} className={summary.saveState} data-state="pending" role="status">
				<McIcon name="warning" size={18} />
				<span>
					{week} của lớp {arenaClassLabel(data, [session.classId])} đang mở lại nên chưa tính vào
					điểm của cả lớp.{' '}
					<button
						type="button"
						className={styles.smallButton}
						disabled={saving || busyId === session.id}
						title={saving ? 'Đợi lưu xong mọi lượt rồi mới chốt' : undefined}
						onClick={() => onFinalize(session.id)}
					>
						{busyId === session.id ? 'Đang chốt…' : `Chốt lại ${week}`}
					</button>
				</span>
			</p>
		);
	});
}
