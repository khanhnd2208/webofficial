import NotFoundPanel from '@/components/site/NotFoundPanel';
import { UNRELEASED_CLOSED_MESSAGE } from '@/features/unreleased-quiz/availability';

/** The workshop is over: its links say goodbye on a page of the notebook, like every other page. */
export function UnreleasedClosedNotice() {
	return (
		<NotFoundPanel eyebrow="UNRELEASED" title={UNRELEASED_CLOSED_MESSAGE}>
			Workshop UNRELEASED đã khép lại. Cảm ơn mọi người đã tham gia và đồng hành cùng mình!
		</NotFoundPanel>
	);
}
