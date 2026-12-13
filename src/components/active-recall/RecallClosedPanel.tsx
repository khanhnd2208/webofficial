import FarewellPanel from '@/components/site/FarewellPanel';
import NotFoundPanel from '@/components/site/NotFoundPanel';
import type { RecallClosure } from '@/features/active-recall/closureTime';
import { formatVnTime } from '@/features/active-recall/closureTime';
import type { PublicRecallLetter } from '@/features/active-recall/letters/types';

import RecallLetters from './RecallLetters';

/**
 * Shown in place of any Active Recall page while the lecturer has closed it. A course that has
 * ended says goodbye instead; its letters stay readable when the page passes them.
 */
export default function RecallClosedPanel({
	closure,
	back,
	letters = [],
	classSlug,
}: {
	closure: Extract<RecallClosure, { closed: true }>;
	back?: { href: string; label: string };
	letters?: PublicRecallLetter[];
	classSlug?: string;
}) {
	if (closure.ended) {
		return (
			<FarewellPanel>
				{letters.length ? <RecallLetters letters={letters} classSlug={classSlug} /> : null}
			</FarewellPanel>
		);
	}
	return (
		<NotFoundPanel eyebrow="Ôn tập" title="Ôn tập đang tạm đóng" primary={back}>
			{closure.reopensAt
				? `Giảng viên đã tạm đóng phần ôn tập. Trang sẽ mở lại lúc ${formatVnTime(closure.reopensAt)}.`
				: 'Giảng viên đã tạm đóng phần ôn tập. Trang sẽ mở lại khi giảng viên bật lại.'}
		</NotFoundPanel>
	);
}
