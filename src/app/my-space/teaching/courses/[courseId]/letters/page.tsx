import { notFound } from 'next/navigation';

import { TeachingLettersWorkspace } from '@/components/teaching/admin/TeachingLettersWorkspace';
import { getAdminRecallLetterBoard } from '@/features/active-recall';
import { getTeachingCourse } from '@/features/teaching';
import { AppError } from '@/lib/appError';

export const dynamic = 'force-dynamic';

export default async function TeachingLettersPage({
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
	const board = await getAdminRecallLetterBoard(courseId);
	return (
		<TeachingLettersWorkspace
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
