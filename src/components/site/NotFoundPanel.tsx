import Link from 'next/link';

import { routes } from '@/config/routes';

import BookSheet from './BookSheet';
import HistoryBackButton from './HistoryBackButton';

/**
 * Body of every 404: says what was missing in plain words and always offers the cover (the site's
 * map) plus the page the visitor came from, never a dead end.
 */
export default function NotFoundPanel({
	eyebrow = '404',
	title = 'Không tìm thấy trang',
	children = 'Đường dẫn không tồn tại hoặc nội dung đã được di chuyển.',
	primary,
}: {
	eyebrow?: string;
	title?: string;
	children?: React.ReactNode;
	/** An extra destination that fits the missing page, e.g. the course catalog. */
	primary?: { href: string; label: string };
}) {
	return (
		<BookSheet withHeader>
			<div className="book-short">
				<p className="book-kicker">{eyebrow}</p>
				<h1 className="book-title">{title}</h1>
				<div className="book-lead">{children}</div>
				<div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-3">
					{primary ? (
						<Link href={primary.href} className="book-button">
							{primary.label}
						</Link>
					) : null}
					<Link
						href={routes.home}
						className={primary ? 'book-button book-button--plain' : 'book-button'}
					>
						Về trang chủ
					</Link>
					<HistoryBackButton className="book-link book-link--quiet" />
				</div>
			</div>
		</BookSheet>
	);
}
