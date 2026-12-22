import Link from 'next/link';

import { ENDED_COURSE_TITLE } from '@/config/endedCourses';
import { routes } from '@/config/routes';

/**
 * Shown in place of every learner page of a course that has ended (see `@/config/endedCourses`).
 * `children` holds what stays open after the goodbye, e.g. the lecturer's letters.
 */
export default function FarewellPanel({
	eyebrow,
	children,
	testId = 'course-farewell',
}: {
	/** Course name or code, so learners know which course said goodbye. */
	eyebrow?: string;
	children?: React.ReactNode;
	testId?: string;
}) {
	return (
		<main className="book-short" data-testid={testId}>
			{eyebrow ? <p className="book-kicker">{eyebrow}</p> : null}
			<h1 className="book-title">{ENDED_COURSE_TITLE}</h1>
			{children ? <div className="mt-8">{children}</div> : null}
			<Link href={routes.home} className="book-link mt-7">
				Về trang chủ
			</Link>
		</main>
	);
}
