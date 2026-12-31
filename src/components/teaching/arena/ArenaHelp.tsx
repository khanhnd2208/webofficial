'use client';

import { McIcon } from '@/components/workspace/ui';
import { LEARNING_EXPERIENCE_NAME } from '@/features/teaching/domain/learningExperience';

import styles from './arena.module.css';
import help from './arenaHelp.module.css';
import { useArenaDialogFocus } from './useArenaDialogFocus';

const STEPS: Array<{ title: string; text: string }> = [
	{
		title: 'Bắt một bạn',
		text: 'Bấm “Bắt!” để boss gọi ngẫu nhiên, hoặc “Gọi chỉ định” để chọn đúng bạn bạn muốn.',
	},
	{
		title: 'Hỏi',
		text: 'Câu hỏi hiện to cho cả lớp. Nghe trả lời xong mới bấm “Hiện đáp án”.',
	},
	{
		title: 'Chấm',
		text: 'Đạt thì chọn mức CP, boss mất máu. Chưa đạt thì ghi một Gift, boss hồi máu. Điểm lưu ngay.',
	},
	{
		title: 'Tổng kết',
		text: 'Gọi xong, mở “Tổng kết” để xem lại cả lớp rồi kết thúc phiên.',
	},
];

const KEYS: Array<{ keys: string[]; text: string }> = [
	{ keys: ['Space'], text: 'Bắt một bạn; bấm lần nữa để bỏ qua đoạn boss đi tìm' },
	{ keys: ['A'], text: 'Hiện đáp án' },
	{ keys: ['PgUp', 'PgDn'], text: 'Đọc tiếp nội dung dài hoặc đổi nhóm khi phóng tên' },
	{ keys: ['Q'], text: 'Đổi câu hỏi' },
	{ keys: ['1', '2', '3'], text: 'Đạt, cộng 0,5 / 1 / 2 CP' },
	{ keys: ['4'], text: 'Không điểm: tính là đã trả lời, CP giữ nguyên' },
	{ keys: ['0'], text: 'Chưa đạt, thêm 1 Gift' },
	{ keys: ['G'], text: 'Giữ câu này để hỏi lại' },
	{ keys: ['Esc'], text: 'Đóng, không chấm. Bạn đó vẫn giữ lượt' },
];

const RULES = [
	'Mỗi bạn chỉ bị gọi một lần trong phiên. Bạn đã trả lời có dấu ✓ trên đầu.',
	'Câu đã có người trả lời đạt thì không hỏi lại. Câu chưa đạt sẽ quay lại sau.',
	'Khi một bạn chưa đạt, bạn khác có thể trả lời thay để được CP. Lượt đó không tính là đã bị gọi.',
	'CP trong tuần giữ mức cao nhất, nên trả lời thêm không làm giảm điểm.',
	`Bạn ${LEARNING_EXPERIENCE_NAME.CHALLENGE} có 30 giây suy nghĩ. Hết giờ, giảng viên vẫn là người chấm.`,
	'Tải lại trang hay đóng máy không mất phiên. Phiên chỉ đóng khi bạn bấm “Kết thúc phiên”.',
];

/** How the game is played, its keys and its rules: one place, opened when needed. */
export function ArenaHelp({ onClose }: { onClose: () => void }) {
	const dialogRef = useArenaDialogFocus(onClose);
	return (
		<div className={styles.setupBackdrop} data-layer="top" onClick={onClose}>
			<section
				ref={dialogRef}
				tabIndex={-1}
				className={`${styles.setup} ${help.panel}`}
				role="dialog"
				aria-modal="true"
				aria-labelledby="arena-help-title"
				onClick={(event) => event.stopPropagation()}
			>
				<header className={styles.setupHead}>
					<h2 id="arena-help-title" tabIndex={-1} data-dialog-initial-focus>
						Cách chơi
					</h2>
					<button
						type="button"
						className={styles.iconButton}
						onClick={onClose}
						aria-label="Đóng cách chơi"
						title="Đóng (Esc)"
					>
						<McIcon name="close" size={20} />
					</button>
				</header>
				<div className={help.body}>
					<ol className={help.steps}>
						{STEPS.map((step) => (
							<li key={step.title}>
								<strong>{step.title}</strong>
								<span>{step.text}</span>
							</li>
						))}
					</ol>
					<div className={help.columns}>
						<section>
							<h3>Phím tắt</h3>
							<dl className={help.keys}>
								{KEYS.map((item) => (
									<div key={item.keys.join()}>
										<dt>
											{item.keys.map((key) => (
												<kbd key={key}>{key}</kbd>
											))}
										</dt>
										<dd>{item.text}</dd>
									</div>
								))}
							</dl>
						</section>
						<section>
							<h3>Luật chơi</h3>
							<ul className={help.rules}>
								{RULES.map((rule) => (
									<li key={rule}>{rule}</li>
								))}
							</ul>
						</section>
					</div>
				</div>
			</section>
		</div>
	);
}
