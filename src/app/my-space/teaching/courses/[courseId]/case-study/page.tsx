import { notFound } from 'next/navigation';

import { TeachingCaseStudyWorkspace } from '@/components/teaching/admin/TeachingCaseStudyWorkspace';
import { getAdminCaseStudyBoard } from '@/features/active-recall';
import { getTeachingCourse } from '@/features/teaching';
import { AppError } from '@/lib/appError';

export const dynamic = 'force-dynamic';

export default async function TeachingCaseStudyPage({
	params,
}: {
	params: Promise<{ courseId: string }>;
}) {
	const { courseId } = await params;
	let course: Awaited<ReturnType<typeof getTeachingCourse>>;
	try {
		course = await getTeachingCourse(courseId);
	} catch (error) {
		if (error instanceof AppError && error.status === 404) notFound();
		throw error;
	}
	const board = await getAdminCaseStudyBoard(courseId);
	return (
		<TeachingCaseStudyWorkspace
			course={{
				id: course.id,
				courseCode: course.courseCode,
				courseName: course.courseName,
				archived: course.status === 'ARCHIVED',
			}}
			board={board}
		/>
	);
}
