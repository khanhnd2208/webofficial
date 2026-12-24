'use client';

import type { TeachingSessionRecord } from '@/features/teaching/types';

import { isCpFinalized, isCpReopened } from './arenaGame';
import styles from './arena.module.css';
import setup from './arenaSetup.module.css';

/** Session lock state in one line, with the button that opens the week's CP or finalizes it again. */
export function ArenaCpStatus({
	session,
	opening,
	onOpen,
	onFinalize,
}: {
	session: TeachingSessionRecord;
	opening: boolean;
	onOpen: (sessionId: string) => void;
	onFinalize: (sessionId: string) => void;
}) {
	if (isCpReopened(session)) {
		return (
			<span className={setup.cpRow}>
				<span className={styles.setupHint} data-tone="warn">
					CP tuần {session.weekNumber} đang mở lại, chưa tính vào điểm. Chấm xong nhớ chốt lại.
				</span>
				<button
					type="button"
					className={styles.smallButton}
					disabled={opening}
					onClick={() => onFinalize(session.id)}
				>
					{opening ? 'Đang chốt…' : `Chốt lại CP tuần ${session.weekNumber}`}
				</button>
			</span>
		);
	}
	if (session.participationOpen) {
		return (
			<span className={styles.setupHint} data-tone="ok">
				CP tuần {session.weekNumber} đang mở
			</span>
		);
	}
	return (
		<span className={setup.cpRow}>
			<span className={styles.setupHint} data-tone="warn">
				CP tuần {session.weekNumber}{' '}
				{isCpFinalized(session)
					? 'đã chốt. Mở lại thì CP tuần này chưa tính vào điểm của cả lớp cho tới khi chốt lại.'
					: 'đang khóa'}
			</span>
			<button
				type="button"
				className={styles.smallButton}
				disabled={opening}
				onClick={() => onOpen(session.id)}
			>
				{opening ? 'Đang mở…' : `Mở chấm CP tuần ${session.weekNumber}`}
			</button>
		</span>
	);
}
