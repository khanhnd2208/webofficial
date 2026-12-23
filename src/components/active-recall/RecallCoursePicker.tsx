import Link from 'next/link';

import BookSheet from '@/components/site/BookSheet';
import { routes } from '@/config/routes';

import styles from './RecallCourseIndex.module.css';

export type RecallPickerCourse = {
	id: string;
	href: string;
	courseName: string;
	deckCount: number;
	cardCount: number;
};

/**
 * Legacy Active Recall address: one choice per course instead of every course's
 * decks in one list. Each choice opens that course's own page, with its test and
 * Case Study.
 */
export default function RecallCoursePicker({ courses }: { courses: RecallPickerCourse[] }) {
	return (
		<BookSheet className={styles.page}>
			<div className={styles.inner}>
				<header className={styles.head}>
					<p className="book-kicker">Ôn tập</p>
					<h1 className="book-title">Active Recall</h1>
					<p className="book-lead">
						{courses.length
							? 'Chọn môn bạn muốn ôn.'
							: 'Hiện chưa có bộ thẻ nào đang mở. Khi có môn mới, bộ thẻ sẽ hiện ở đây.'}
					</p>
				</header>

				{courses.length === 0 ? (
					<Link href={routes.learnCourses} className="book-link mt-7">
						Về trang Học tập
					</Link>
				) : (
					<ul className="mt-4" aria-label="Chọn môn ôn tập">
						{courses.map((course) => (
							<li key={course.id}>
								<Link href={course.href} className="book-row">
									<span className="book-row-label">{course.courseName}</span>
									<span className="book-row-leader" aria-hidden="true" />
									<span className="book-row-end">
										{course.deckCount} bài · {course.cardCount} thẻ
									</span>
								</Link>
							</li>
						))}
					</ul>
				)}
				{courses.length ? (
					<p className={styles.note}>Tiến độ chỉ lưu trên trình duyệt này, không cần đăng nhập.</p>
				) : null}
			</div>
		</BookSheet>
	);
}
