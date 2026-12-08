import NotFoundPanel from '@/components/site/NotFoundPanel';
import type { RecallClosure } from '@/features/active-recall/closureTime';
import { formatVnTime } from '@/features/active-recall/closureTime';

/** Shown in place of any Active Recall page while the lecturer has closed it. */
export default function RecallClosedPanel({
	closure,
	back,
}: {
	closure: Extract<RecallClosure, { closed: true }>;
	back?: { href: string; label: string };
}) {
	return (
		<NotFoundPanel eyebrow="Ôn tập" title="Ôn tập đang tạm đóng" primary={back}>
			{closure.reopensAt
				? `Giảng viên đã tạm đóng phần ôn tập. Trang sẽ mở lại lúc ${formatVnTime(closure.reopensAt)}.`
				: 'Giảng viên đã tạm đóng phần ôn tập. Trang sẽ mở lại khi giảng viên bật lại.'}
		</NotFoundPanel>
	);
}
