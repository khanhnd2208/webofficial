import IntroLanding from '@/components/site/IntroLanding';
import { listPublishedCoursePreviews } from '@/features/learn/publicCatalog';
import type { LearnerShelf } from '@/types/learnerShelf';

/** The open courses for the Học tập spread. A build may run without a database: it then prints none. */
async function openCourses() {
	try {
		const courses = await listPublishedCoursePreviews();
		return courses.map(({ slug, title, lessonCount }) => ({ slug, title, lessonCount }));
	} catch (error) {
		if (process.env.NEXT_PHASE === 'phase-production-build') return [];
		throw error;
	}
}

/**
 * The notebook, open at whichever of its addresses the route is (`cover/notebookAddress.ts`). A
 * route that knows who is signed in passes their `shelf`; elsewhere the browser asks for it.
 */
export default async function NotebookPage({ shelf = null }: { shelf?: LearnerShelf | null }) {
	return (
		<>
			{/* The photograph of the book is the largest paint. */}
			<link
				rel="preload"
				as="image"
				href="/brand/notebook/page-phone.webp"
				media="(max-width: 639px)"
			/>
			<link
				rel="preload"
				as="image"
				href="/brand/notebook/spread.webp"
				media="(width > 1000px) and (orientation: landscape)"
			/>
			<IntroLanding courses={await openCourses()} shelf={shelf} />
		</>
	);
}
