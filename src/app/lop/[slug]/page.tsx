import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';

import RecallClosedPanel from '@/components/active-recall/RecallClosedPanel';
import PublicEditorialShell from '@/components/site/PublicEditorialShell';
import { RememberClassVisit } from '@/components/site/RecentClasses';
import SiteHeader from '@/components/site/SiteHeader';
import { COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT } from '@/components/site/cover/coverAtmosphere';
import { SurfaceTheme } from '@/components/ui/SurfaceTheme';
import { StudentClassBoard } from '@/components/teaching/public/StudentClassBoard';
import {
	getClassIdBySlug,
	getPublicClassBoard,
	teacherScope,
	teachingViewer,
} from '@/features/teaching';
import { isTeachingGroupBoardEnabled } from '@/features/teaching/groupBoardAvailability';
import { auth } from '@/lib/auth';
import { routes } from '@/config/routes';
import { redirect } from 'next/navigation';

type PublicClassPageProps = {
	params: Promise<{ slug: string }>;
	searchParams?: Promise<{ tab?: string; tutorial?: string }>;
};

const getBoard = cache(getPublicClassBoard);

export async function generateMetadata({ params }: PublicClassPageProps): Promise<Metadata> {
	const { slug } = await params;
	const board = await getBoard(slug);
	return {
		title: board ? `${board.title} · ${board.courseCode}` : 'Lớp học',
		description: board?.summary || 'Trang thông tin lớp học và bảng điểm danh',
		robots: { index: false, follow: false, nocache: true },
	};
}

export const dynamic = 'force-dynamic';

export default async function PublicClassPage({ params, searchParams }: PublicClassPageProps) {
	const { slug } = await params;
	const query = await searchParams;
	const tab = query?.tab;
	const tutorial = query?.tutorial;
	const groupBoardEnabled = isTeachingGroupBoardEnabled();
	if (tab === 'groups' && !groupBoardEnabled) redirect(routes.teachingPublicClass(slug));
	const session = await auth();
	const viewer = session?.user ? teachingViewer(session.user) : null;

	const board = await getBoard(slug);
	if (!board) notFound();
	const ended =
		board.recallClosure?.closed && board.recallClosure.ended ? board.recallClosure : null;

	const classId = viewer ? await getClassIdBySlug(slug, teacherScope(viewer)) : null;

	return (
		<>
			<script dangerouslySetInnerHTML={{ __html: COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT }} />
			<SurfaceTheme
				surface="teaching"
				audience="student"
				className="mc mc-studio min-h-screen bg-canvas text-ink"
			>
				<PublicEditorialShell as="div" bareContent pageNumber="tr. 03" testId="student-class-page">
					<SiteHeader
						trail={[
							{ label: 'Học tập', href: routes.learnCourses },
							{ label: 'Lớp học', href: routes.classes },
							{ label: board.courseCode || board.title },
						]}
					/>
					{ended ? (
						// The course has ended: only the goodbye and the lecturer's letters remain.
						<RecallClosedPanel closure={ended} letters={board.letters} classSlug={slug} />
					) : (
						<>
							<RememberClassVisit slug={slug} title={board.title} code={board.courseCode} />
							<main className="mx-auto w-[min(100%-2rem,74rem)] py-8 sm:w-[min(100%-3rem,74rem)] sm:py-10">
								<StudentClassBoard
									board={board}
									groupBoardEnabled={groupBoardEnabled}
									manageHref={classId ? routes.mySpaceTeachingClass(classId) : undefined}
									initialTab={tab}
									initialTutorialId={tutorial}
								/>
							</main>
						</>
					)}
				</PublicEditorialShell>
			</SurfaceTheme>
		</>
	);
}
