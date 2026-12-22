import BookSheet from '@/components/site/BookSheet';

/** Wait state for the course pages under /my-space/courses: the page, not written on yet. */
export default function LearnCatalogLoading() {
	return (
		<BookSheet>
			<p className="book-kicker" aria-busy="true">
				Đang mở khóa học…
			</p>
		</BookSheet>
	);
}
