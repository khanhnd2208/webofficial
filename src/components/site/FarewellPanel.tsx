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
		<main
			className="flex min-h-[70vh] flex-col items-center justify-center px-6 py-16"
			data-testid={testId}
		>
			<div className="mx-auto flex max-w-md flex-col items-center text-center">
				{eyebrow ? (
					<p className="text-caption font-semibold uppercase tracking-[0.08em] text-accent">
						{eyebrow}
					</p>
				) : null}
				<h1 className="mt-2.5 font-display type-page-title font-medium text-ink">
					{ENDED_COURSE_TITLE}
				</h1>
				{children ? <div className="mt-8">{children}</div> : null}
				<Link
					href={routes.home}
					className="mt-8 text-sm font-semibold text-foreground-secondary hover:text-foreground"
				>
					Về trang chủ
				</Link>
			</div>
		</main>
	);
}
