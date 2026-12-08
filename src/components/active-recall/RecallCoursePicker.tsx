import Link from 'next/link';

import { Icon } from '@/components/ui/Icon';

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
		<main className={styles.page}>
			<div className={styles.inner}>
				<header className={styles.head}>
					<p className={styles.kicker}>Ôn tập</p>
					<h1 className={styles.title}>Active Recall</h1>
					<p className={styles.lead}>Chọn môn bạn muốn ôn.</p>
				</header>

				{courses.length === 0 ? (
					<p className={styles.empty}>Chưa có bộ thẻ nào được xuất bản.</p>
				) : (
					<ul className={`${styles.actions} ${styles.courseList}`} aria-label="Chọn môn ôn tập">
						{courses.map((course) => (
							<li key={course.id}>
								<Link href={course.href} className={styles.test}>
									<span className={styles.actionIcon} aria-hidden="true">
										<Icon name="layers" size={20} />
									</span>
									<span className={styles.actionText}>
										<span className={styles.actionLabel}>Active Recall</span>
										<span className={styles.actionTitle}>{course.courseName}</span>
										<span className={styles.actionMeta}>
											<span className="tabular-nums">{course.deckCount}</span> bài ·{' '}
											<span className="tabular-nums">{course.cardCount}</span> thẻ
										</span>
									</span>
									<Icon
										name="arrow_forward"
										size={18}
										className={styles.actionArrow}
										aria-hidden="true"
									/>
								</Link>
							</li>
						))}
					</ul>
				)}
				<p className={styles.note}>Tiến độ chỉ lưu trên trình duyệt này, không cần đăng nhập.</p>
			</div>
		</main>
	);
}
