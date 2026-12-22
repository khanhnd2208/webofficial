import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';

import LearnCompleteButton from '@/components/learn/LearnCompleteButton';
import LearnDiscussionIntro from '@/components/learn/LearnDiscussionIntro';
import LearnDiscussionViewer from '@/components/learn/LearnDiscussionViewer';
import LearnCourseOverview from '@/components/learn/LearnCourseOverview';
import LearnCurriculum from '@/components/learn/LearnCurriculum';
import { LearnIcon } from '@/components/learn/LearnIcon';
import LearnMarkdown from '@/components/learn/LearnMarkdown';
import LearnMobileToc from '@/components/learn/LearnMobileToc';
import LearnNotesDrawer from '@/components/learn/LearnNotesDrawer';
import { LearnKeyboardNav } from '@/components/learn/LearnPlayerChrome';
import LearnReaderFrame from '@/components/learn/LearnReaderFrame';
import LearnReaderPrefs from '@/components/learn/LearnReaderPrefs';
import LearnReadingToc from '@/components/learn/LearnReadingToc';
import LearnStudyTracker from '@/components/learn/LearnStudyTracker';
import FarewellPanel from '@/components/site/FarewellPanel';
import PublicEditorialShell from '@/components/site/PublicEditorialShell';
import SiteHeader from '@/components/site/SiteHeader';
import { COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT } from '@/components/site/cover/coverAtmosphere';
import { ENDED_COURSE_TITLE, isEndedLearnCourse } from '@/config/endedCourses';
import { routes } from '@/config/routes';
import { formatMinutes } from '@/features/learn/content';
import { buildLearnCourseMetadata } from '@/features/learn/courseMetadata';
import { titleHasLessonNumber } from '@/features/learn/format';
import { readingOutline } from '@/features/learn/outline';
import { isRequiredSection, summarizeCourse, toCurriculumLessons } from '@/features/learn/progress';
import {
	getLearnCourseOutline,
	getLearnProgress,
	getLearnReaderSection,
} from '@/features/learn/service';
import { LEARN_SECTION_KIND_LABELS } from '@/features/learn/types';
import { auth } from '@/lib/auth';
import { incomingLearnPath } from '@/lib/auth/incomingPath';

import { learnViewerFrom } from '../viewer';

export const dynamic = 'force-dynamic';

type Props = {
	params: Promise<{ slug: string }>;
	searchParams: Promise<{ s?: string | string[] }>;
};

export async function generateMetadata({ params, searchParams }: Props): Promise<Metadata> {
	const [{ slug }, query, session] = await Promise.all([params, searchParams, auth()]);
	if (isEndedLearnCourse(slug)) {
		return { title: ENDED_COURSE_TITLE, robots: { index: false, follow: false } };
	}
	const viewer = learnViewerFrom(session);
	const course = await getLearnCourseOutline(slug, viewer);
	const requested = typeof query.s === 'string' ? query.s : undefined;
	return buildLearnCourseMetadata(course, requested);
}

export default async function LearnCoursePage({ params, searchParams }: Props) {
	const [{ slug }, query, session] = await Promise.all([params, searchParams, auth()]);
	// An ended course says goodbye on every link; the lecturer still edits it in Studio.
	if (isEndedLearnCourse(slug)) {
		return (
			<>
				<script dangerouslySetInnerHTML={{ __html: COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT }} />
				<PublicEditorialShell
					as="div"
					pageNumber="tr. 02"
					testId="course-ended-page"
					header={<SiteHeader trail={[{ label: 'Học tập', href: routes.learnCourses }]} />}
				>
					<FarewellPanel />
				</PublicEditorialShell>
			</>
		);
	}
	const viewer = learnViewerFrom(session);
	const signedIn = Boolean(session?.user);
	const requested = typeof query.s === 'string' ? query.s : undefined;
	// A section needs an account; send the guest to sign in and back to this exact URL.
	if (requested && !signedIn) {
		redirect(`${routes.login}?from=${encodeURIComponent(await incomingLearnPath())}`);
	}

	const course = await getLearnCourseOutline(slug, viewer);
	if (!course) notFound();

	// Without a section the course opens on its overview, like any LMS course home.
	if (!requested) {
		const progress = signedIn ? await getLearnProgress(viewer.userId, course.id) : {};
		const summary = summarizeCourse(course, progress);
		return (
			<>
				<script dangerouslySetInnerHTML={{ __html: COVER_ATMOSPHERE_BOOTSTRAP_SCRIPT }} />
				{signedIn && !viewer.isAdmin ? (
					<LearnStudyTracker userId={viewer.userId} courseSlug={course.slug} sectionId={null} />
				) : null}
				<LearnCourseOverview
					course={course}
					summary={summary}
					isAdmin={viewer.isAdmin}
					signedIn={signedIn}
				/>
			</>
		);
	}

	const [progress, requestedSection] = await Promise.all([
		getLearnProgress(viewer.userId, course.id),
		getLearnReaderSection(course.id, requested),
	]);
	const summary = summarizeCourse(course, progress);
	const flat = summary.sections;
	let current = flat.find((section) => section.id === requested) ?? null;
	let section = current ? requestedSection : null;
	if (!current) {
		current = summary.nextSection ?? flat[0] ?? null;
		section = current ? await getLearnReaderSection(course.id, current.id) : null;
	}
	const position = current ? flat.indexOf(current) : -1;
	const previous = position > 0 ? flat[position - 1] : null;
	const next = position >= 0 && position < flat.length - 1 ? flat[position + 1] : null;
	const state = section ? progress[section.id] : undefined;
	const overviewHref = routes.learnCourse(course.slug);
	const previousHref = previous ? routes.learnCourse(course.slug, previous.id) : null;
	const nextHref = next ? routes.learnCourse(course.slug, next.id) : null;
	const remaining = flat.filter((item) => isRequiredSection(item.type) && !item.completed);
	const finishesCourse = Boolean(
		current && remaining.length === 1 && remaining[0].id === current.id,
	);

	const outlineHead = (
		<div className="ln-outline-head">
			<p className="ln-outline-head__line tabular-nums">
				{summary.completedCount}/{summary.totalCount} mục
				{summary.remainingMinutes ? ` · còn ${formatMinutes(summary.remainingMinutes)}` : ''}
			</p>
			<div className="ln-bar ln-bar--thin" aria-hidden="true">
				<span style={{ width: `${summary.percent}%` }} />
			</div>
		</div>
	);

	const outline = (
		<nav aria-label="Mục lục khóa học">
			<LearnCurriculum
				courseSlug={course.slug}
				lessons={toCurriculumLessons(summary.lessons)}
				openLessonId={current?.lessonId}
				currentId={current?.id}
				compact
			/>
		</nav>
	);

	const headings =
		section?.type === 'READING' && section.markdown ? readingOutline(section.markdown) : [];

	function primaryAction() {
		if (!section || !current || section.type !== 'READING') return null;
		return (
			<LearnCompleteButton
				key={`${section.id}:${Boolean(state?.completed)}`}
				sectionId={section.id}
				completed={Boolean(state?.completed)}
				nextHref={nextHref}
				nextTitle={next?.title}
				finishesCourse={finishesCourse}
				overviewHref={overviewHref}
			/>
		);
	}

	const header = (
		<>
			<Link
				href={overviewHref}
				className="ln-topbar__back"
				title="Về trang khóa học (O)"
				aria-label={`Về trang khóa học: ${course.title}`}
			>
				<LearnIcon name="arrowLeft" size={16} className="shrink-0" />
				<span className="ln-topbar__title">
					<span className="ln-topbar__course">{course.title}</span>
					{current ? (
						<span className="ln-topbar__section">
							<LearnIcon name="chevronRight" size={14} className="ln-topbar__sep" />
							<span className="truncate">{current.title}</span>
						</span>
					) : null}
				</span>
				<span className="ln-topbar__short">Khóa học</span>
			</Link>
			<div className="ln-topbar__tools">
				<span
					className="ln-topbar__count tabular-nums"
					aria-label={`Đã hoàn thành ${summary.completedCount} trên ${summary.totalCount} mục`}
				>
					<LearnIcon name="checkCircle" size={14} />
					{summary.completedCount}/{summary.totalCount}
				</span>
				<span className="ln-topbar__divider" aria-hidden="true" />
				<LearnReaderPrefs />
				{section ? (
					<LearnNotesDrawer
						key={section.id}
						sectionId={section.id}
						initialNote={state?.note ?? ''}
					/>
				) : null}
				{viewer.isAdmin ? (
					<Link
						href={routes.learnStudio(course.slug, current?.id)}
						className="ln-btn ln-btn--ghost ln-btn--sm ln-topbar__studio"
					>
						<LearnIcon name="edit" size={14} /> Soạn bài
					</Link>
				) : null}
			</div>
		</>
	);

	return (
		<LearnReaderFrame header={header} outlineHead={outlineHead} outline={outline}>
			{!viewer.isAdmin ? (
				<LearnStudyTracker
					userId={viewer.userId}
					courseSlug={course.slug}
					sectionId={section?.id ?? null}
				/>
			) : null}
			<LearnKeyboardNav
				previousHref={previousHref}
				nextHref={nextHref}
				overviewHref={overviewHref}
			/>
			{!section || !current ? (
				<div className="ln-reader__empty">
					<h1 className="ln-reader__title">{course.title}</h1>
					<p className="mt-4 text-ink-secondary">Khóa học này chưa có nội dung.</p>
				</div>
			) : (
				<div className="ln-reader-layout" data-rail={headings.length >= 3 ? 'true' : undefined}>
					<article className="ln-reader" key={section.id}>
						<p className="ln-reader__eyebrow">
							{titleHasLessonNumber(current.lessonTitle) ? null : (
								<>
									Bài {current.lessonIndex + 1}
									<span aria-hidden="true"> · </span>
								</>
							)}
							<Link href={overviewHref}>{current.lessonTitle}</Link>
						</p>
						<h1 className="ln-reader__title">{section.title}</h1>
						<p className="ln-reader__meta">
							{LEARN_SECTION_KIND_LABELS[section.type]}
							<span aria-hidden="true"> · </span>
							{formatMinutes(section.minutes)}
							{state?.completed ? (
								<>
									<span aria-hidden="true"> · </span>
									<span className="ln-reader__done">✓ Đã hoàn thành</span>
								</>
							) : null}
						</p>
						{section.summary ? <p className="ln-reader__lead">{section.summary}</p> : null}

						{section.keyTakeaways.length ? (
							<aside className="ln-takeaways" aria-label="Ý chính">
								<p className="ln-takeaways__label">Bạn sẽ nắm được</p>
								<ul>
									{section.keyTakeaways.map((item) => (
										<li key={item}>{item}</li>
									))}
								</ul>
							</aside>
						) : null}

						{section.type === 'DISCUSSION' ? (
							section.discussion ? (
								<>
									{section.markdown.trim() ? (
										<LearnDiscussionIntro sectionId={section.id}>
											<LearnMarkdown markdown={section.markdown} />
										</LearnDiscussionIntro>
									) : null}
									<LearnDiscussionViewer
										sectionId={section.id}
										discussion={section.discussion}
										completed={Boolean(state?.completed)}
										nextHref={nextHref}
										nextTitle={next?.title}
										finishesCourse={finishesCourse}
										overviewHref={overviewHref}
									/>
								</>
							) : (
								<p className="mt-8 text-ink-secondary">Mục này chưa có câu hỏi.</p>
							)
						) : (
							<>
								{section.markdown ? (
									<>
										{headings.length >= 3 ? <LearnMobileToc headings={headings} /> : null}
										<LearnMarkdown markdown={section.markdown} />
									</>
								) : (
									<p className="mt-8 text-ink-secondary">Mục này chưa có nội dung.</p>
								)}
							</>
						)}

						<footer className="ln-reader__footer">
							{previous && previousHref ? (
								<Link href={previousHref} className="ln-pager">
									<span className="ln-pager__dir">
										<LearnIcon name="arrowLeft" size={14} />
										Mục trước
									</span>
									<span className="ln-pager__title">{previous.title}</span>
								</Link>
							) : (
								<span />
							)}
							<div className="ln-reader__action">{primaryAction()}</div>
						</footer>
					</article>
					{headings.length >= 3 ? (
						<LearnReadingToc key={`toc-${section.id}`} headings={headings} />
					) : null}
				</div>
			)}
			{section && current ? (
				<div className="ln-actionbar">
					{previousHref ? (
						<Link href={previousHref} className="ln-icon-btn" aria-label="Mục trước">
							<LearnIcon name="chevronLeft" size={18} />
						</Link>
					) : (
						<span className="ln-icon-btn" aria-disabled="true">
							<LearnIcon name="chevronLeft" size={18} />
						</span>
					)}
					<div className="ln-actionbar__primary">{primaryAction()}</div>
					{nextHref ? (
						<Link href={nextHref} className="ln-icon-btn" aria-label="Mục tiếp">
							<LearnIcon name="chevronRight" size={18} />
						</Link>
					) : (
						<span className="ln-icon-btn" aria-disabled="true">
							<LearnIcon name="chevronRight" size={18} />
						</span>
					)}
				</div>
			) : null}
		</LearnReaderFrame>
	);
}
