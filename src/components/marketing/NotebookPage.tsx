import IntroLanding from '@/components/site/IntroLanding';
import { COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT } from '@/components/site/cover/coverAtmosphere';
import { listPublishedCoursePreviews } from '@/features/learn/publicCatalog';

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

/** The notebook, open at whichever of its addresses the route is (`cover/notebookAddress.ts`). */
export default async function NotebookPage() {
	return (
		<>
			<script dangerouslySetInnerHTML={{ __html: COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT }} />
			{/* The day scene is the largest paint; the night one follows from the stylesheet. */}
			<link
				rel="preload"
				as="image"
				href="/brand/notebook/page-phone-day.webp"
				media="(max-width: 639px)"
			/>
			<link
				rel="preload"
				as="image"
				href="/brand/notebook/spread-day.webp"
				media="(min-width: 1001px)"
			/>
			<IntroLanding courses={await openCourses()} />
		</>
	);
}
