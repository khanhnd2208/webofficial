import type { Metadata } from 'next';

import NotFoundPanel from '@/components/site/NotFoundPanel';
import { FMT2026_CLOSED_MESSAGE, FMT2026_IS_CLOSED } from '@/features/fmt2026/availability';

import styles from './stage.module.css';

export const metadata: Metadata = {
	title: 'FMT 2026 · Nhận quà trở về',
	description: 'Quầy bốc quà của FMT 2026.',
	robots: { index: false, follow: false },
};

export default function Fmt2026Page() {
	if (FMT2026_IS_CLOSED) {
		return (
			<NotFoundPanel eyebrow="FMT 2026" title={FMT2026_CLOSED_MESSAGE}>
				Cảm ơn bạn đã ghé chơi. Hẹn gặp lại ở sự kiện lần sau!
			</NotFoundPanel>
		);
	}
	return (
		<iframe
			className={styles.stage}
			title="Quầy quà FMT 2026"
			src="/fmt2026/stage/index.html"
			allowFullScreen
		/>
	);
}
