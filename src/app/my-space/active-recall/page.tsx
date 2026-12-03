import type { Metadata } from 'next';

import RecallCoursePicker from '@/components/active-recall/RecallCoursePicker';
import { routes } from '@/config/routes';
import { listPublishedRecallCourses } from '@/features/active-recall';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
	title: 'Active Recall',
	description: 'Bộ thẻ câu hỏi và đáp án để tự kiểm tra kiến thức.',
};

/** Old shared address: lets learners pick a course instead of mixing every course's decks. */
export default async function ActiveRecallIndexPage() {
	const courses = await listPublishedRecallCourses();
	return (
		<RecallCoursePicker
			courses={courses.map((course) => ({
				id: course.id,
				href: routes.publicCourseRecall(course.id),
				courseName: course.courseName,
				deckCount: course.deckCount,
				cardCount: course.cardCount,
			}))}
		/>
	);
}
