import { NewTeachingClassWorkspace } from '@/components/teaching/admin/NewTeachingClassWorkspace';
import { listTeachingCourses, listTeachingTerms } from '@/features/teaching';
import { getTeachingAdmin } from '@/app/my-space/teaching/viewer';
import { listLecturers } from '@/services/userManagementService';

export const dynamic = 'force-dynamic';

export default async function MySpaceNewTeachingClassPage({
	searchParams,
}: {
	searchParams: Promise<{ courseId?: string }>;
}) {
	if (!(await getTeachingAdmin())) return null;
	const { courseId } = await searchParams;
	const [courses, termSuggestions, lecturers] = await Promise.all([
		listTeachingCourses(),
		listTeachingTerms(),
		listLecturers(),
	]);
	return (
		<div className="py-6 sm:py-8">
			<NewTeachingClassWorkspace
				courses={courses}
				initialCourseId={courses.some((course) => course.id === courseId) ? courseId : undefined}
				termSuggestions={termSuggestions}
				lecturers={lecturers}
			/>
		</div>
	);
}
