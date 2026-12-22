import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import CourseResume from '@/components/learn/CourseResume';
import LearnCatalogBrowser from '@/components/learn/LearnCatalogBrowser';
import NotebookPage from '@/components/marketing/NotebookPage';
import LearningHubHeader from '@/components/site/LearningHubHeader';
import PublicEditorialShell from '@/components/site/PublicEditorialShell';
import SpotIllustration from '@/components/site/SpotIllustration';
import { COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT } from '@/components/site/cover/coverAtmosphere';
import { routes } from '@/config/routes';
import { absoluteUrl } from '@/config/site';
import { listLearnCourses } from '@/features/learn/service';
import { getLearnerShelf, pickResumeCourse } from '@/features/learn/shelf';
import { auth } from '@/lib/auth';

import { learnViewerFrom } from '../my-space/courses/viewer';

import '../learn.css';
import '../learn-book.css';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
	title: 'Học tập',
	description:
		'Xem trước các khóa học của Duy Khánh, nội dung và hành trình học trước khi bắt đầu.',
	alternates: { canonical: absoluteUrl(routes.learnCourses) },
	openGraph: {
		title: 'Khám phá khóa học cùng Duy Khánh',
		description: 'Xem chương trình trước, chọn điều bạn muốn học, bắt đầu theo nhịp của bạn.',
		url: absoluteUrl(routes.learnCourses),
	},
	twitter: {
		card: 'summary_large_image',
		images: [absoluteUrl(`${routes.learnCourses}/opengraph-image`)],
	},
};

function Shell({ children }: { children: React.ReactNode }) {
	return (
		<>
			<script dangerouslySetInnerHTML={{ __html: COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT }} />
			<PublicEditorialShell pageNumber="tr. 02" testId="courses-page">
				{children}
			</PublicEditorialShell>
		</>
	);
}

/**
 * The one course address: the notebook open at Học tập, with the learner's own courses when signed
 * in. `?xem=tat-ca` lists every course with covers and search. Admins manage courses in
 * /admin/learn-courses.
 */
export default async function CoursesPage({
	searchParams,
}: {
	searchParams: Promise<{ xem?: string }>;
}) {
	const [session, query] = await Promise.all([auth(), searchParams]);

	if (!session?.user) return <NotebookPage />;

	const viewer = learnViewerFrom(session);
	// The admin's management list moved into /admin; the old address still leads there.
	if (viewer.isAdmin && query.xem === 'quan-ly') redirect(routes.admin.learnCourses);
	if (query.xem !== 'tat-ca') {
		return <NotebookPage shelf={await getLearnerShelf(viewer, session.user.name)} />;
	}

	const courses = await listLearnCourses(viewer);
	const resume = pickResumeCourse(courses);
	return (
		<Shell>
			<LearningHubHeader
				active="courses"
				title="Tất cả khóa học"
				lead="Tiến độ được lưu theo tài khoản của bạn."
				actions={
					viewer.isAdmin ? (
						<div className="ln-kit">
							<Link href={routes.admin.learnCourses} className="ln-btn">
								Quản lý khóa học
							</Link>
						</div>
					) : null
				}
			/>
			{resume ? <CourseResume course={resume} /> : null}
			{courses.length ? (
				<div className="ln-kit">
					<LearnCatalogBrowser courses={courses} />
				</div>
			) : (
				<div className="mx-auto max-w-xl py-16 text-center">
					<SpotIllustration variant="empty" size={112} className="mx-auto" />
					<p className="mt-6 font-medium">Chưa có khóa học nào</p>
					<p className="mt-2 text-sm text-ink-secondary">
						{viewer.isAdmin
							? 'Mở Quản lý khóa học để soạn và xuất bản khóa đầu tiên.'
							: 'Khi có khóa học được mở, chúng sẽ xuất hiện ở đây.'}
					</p>
				</div>
			)}
		</Shell>
	);
}
