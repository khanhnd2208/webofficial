import { formatVnTime } from '@/features/active-recall/closureTime';

/** Ôn tập tab body while the lecturer has closed Active Recall for this course. */
export function RecallClosedNotice({ reopensAt }: { reopensAt: string | null }) {
	return (
		<div
			id="public-panel-recall"
			role="tabpanel"
			aria-labelledby="public-tab-recall"
			className="public-notes-panel recall-board"
		>
			<div className="recall-board-test" role="status">
				<span className="min-w-0">
					<span className="recall-board-test-title">Ôn tập đang tạm đóng</span>
					<span className="recall-board-test-text">
						{reopensAt
							? `Giảng viên đã tạm đóng phần ôn tập. Mở lại lúc ${formatVnTime(reopensAt)}.`
							: 'Giảng viên đã tạm đóng phần ôn tập. Trang sẽ mở lại khi giảng viên bật lại.'}
					</span>
				</span>
			</div>
		</div>
	);
}
