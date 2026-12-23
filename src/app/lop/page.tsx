import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';

import LearningHubHeader from '@/components/site/LearningHubHeader';
import PublicEditorialShell from '@/components/site/PublicEditorialShell';
import RecentClasses from '@/components/site/RecentClasses';
import SpotIllustration from '@/components/site/SpotIllustration';
import { COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT } from '@/components/site/cover/coverAtmosphere';
import { routes } from '@/config/routes';
import { formatTeachingTerm } from '@/features/teaching/domain/formatTerm';
import { teacherScope, teachingViewer } from '@/features/teaching/domain/viewer';
import { auth } from '@/lib/auth';
import { listActiveClasses, type AdminActiveClass } from '@/services/adminDashboardService';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
	title: 'Lớp học',
	description: 'Các trang lớp bạn đã mở trên thiết bị này.',
	robots: { index: false, follow: false },
};

function EmptyClasses() {
	return (
		<div className="mx-auto max-w-md py-12 text-center" data-testid="classes-empty">
			<SpotIllustration variant="empty" size={112} className="mx-auto" />
			<p className="mt-6 text-body leading-relaxed text-ink-secondary">
				Trang lớp mở bằng link thầy gửi trong nhóm lớp. Mở một lần, lần sau lớp sẽ hiện ở đây.
			</p>
		</div>
	);
}

function TeachingClasses({ classes, total }: { classes: AdminActiveClass[]; total: number }) {
	return (
		<section
			aria-labelledby="teaching-classes-title"
			className="mt-12"
			data-testid="teaching-classes"
		>
			<div className="flex flex-wrap items-baseline justify-between gap-3">
				<h2 id="teaching-classes-title" className="book-heading">
					Lớp đang dạy ({total})
				</h2>
				<Link href={routes.mySpaceTeaching} className="editorial-text-link">
					<span>Mở không gian giảng dạy</span>
					<span aria-hidden="true" className="text-accent">
						→
					</span>
				</Link>
			</div>
			{classes.length ? (
				<ul className="mt-3 border-t border-hairline">
					{classes.map((item) => (
						<li
							key={item.id}
							className="flex flex-col gap-2 border-b border-hairline py-3.5 sm:flex-row sm:items-center sm:gap-4"
						>
							<span className="min-w-0 flex-1">
								<span className="block truncate font-display text-title-3">{item.courseName}</span>
								<span className="block text-footnote text-ink-secondary">
									{[
										item.classCode || item.courseCode,
										item.groupNo && `Nhóm ${item.groupNo}`,
										formatTeachingTerm(item.term),
									]
										.filter(Boolean)
										.join(' · ')}{' '}
									· {item.students} sinh viên
								</span>
							</span>
							<span className="flex shrink-0 flex-wrap items-center gap-x-5 gap-y-1">
								{item.sharedSlug ? (
									<Link
										href={routes.teachingPublicClass(item.sharedSlug)}
										className="editorial-text-link"
									>
										Trang sinh viên
									</Link>
								) : (
									<span className="inline-flex min-h-11 items-center px-0.5 text-subhead font-normal text-ink-secondary">
										Chưa chia sẻ
									</span>
								)}
								<Link href={routes.mySpaceTeachingClass(item.id)} className="editorial-text-link">
									Chấm điểm
								</Link>
							</span>
						</li>
					))}
				</ul>
			) : (
				<p className="mt-3 text-subhead text-ink-secondary">Chưa có lớp nào đang mở.</p>
			)}
		</section>
	);
}

/** Học tập, tab Lớp học, for people who are signed in. Class pages stay unlisted; this only shows the ones opened here. */
export default async function ClassesPage() {
	const session = await auth();
	// A guest's classes are on the Học tập page of the notebook.
	if (!session?.user) redirect(routes.learnCourses);
	const viewer = teachingViewer(session.user);
	const teaching = viewer ? await listActiveClasses(20, teacherScope(viewer)) : null;

	return (
		<>
			<script dangerouslySetInnerHTML={{ __html: COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT }} />
			<PublicEditorialShell pageNumber="tr. 03" testId="classes-page">
				<LearningHubHeader
					active="classes"
					title="Lớp học của bạn"
					lead="Điểm danh, điểm chuyên cần và tài liệu ôn tập của lớp bạn đang học."
				/>
				<RecentClasses className="mt-8" empty={<EmptyClasses />} />
				{teaching ? <TeachingClasses classes={teaching.items} total={teaching.total} /> : null}
			</PublicEditorialShell>
		</>
	);
}
