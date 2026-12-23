import Link from 'next/link';

import { useRecentClasses } from '@/components/site/RecentClasses';
import { routes } from '@/config/routes';
import { learningPage } from '@/content/publicMarketing';
import { loginHrefFrom } from '@/lib/auth/returnPosition';
import type { LearnerShelf, ShelfCourse } from '@/types/learnerShelf';

import type { Place } from './pageTurn';
import {
	ChapterHeading,
	Handwriting,
	LeaderRow,
	PageFoot,
	Spread,
	type SpreadState,
} from './Spread';

export type OpenCourse = Pick<ShelfCourse, 'slug' | 'title' | 'lessonCount'>;

/** As many courses as the page has room for beside the rest. */
const COURSE_LINES = 4;
/** With more of the learner's own courses than this, they take the closing note's place. */
const NOTE_COURSES = 2;

const Arrow = () => <span className="notebook-row-arrow">→</span>;

/** What closes a course's line: how far the learner is, or how long the course is. */
function courseState({ lessonCount, percent, draft }: ShelfCourse) {
	if (draft) return 'bản nháp';
	if (percent >= 100) return 'đã xong';
	return percent > 0 ? `đã học ${percent}%` : `${lessonCount} bài`;
}

function Opening({ text }: { text: string }) {
	return (
		<p className="notebook-body notebook-opening">
			<span className="sr-only">{text}</span>
			<span aria-hidden="true">
				<span className="notebook-dropcap">{text[0]}</span>
				{text.slice(1)}
			</span>
		</p>
	);
}

/** 2.2 for a guest: the open courses, and the way to sign in. */
function OpenCourses({ courses }: { courses: readonly OpenCourse[] }) {
	const { lead, empty, more, resume } = learningPage.courses;
	return (
		<>
			<p className="notebook-body">{courses.length ? lead : empty}</p>
			<ul className="notebook-rows">
				{courses.slice(0, COURSE_LINES).map((course) => (
					<li key={course.slug}>
						<Link className="notebook-row" href={routes.learnCourse(course.slug)}>
							<LeaderRow label={course.title} end={`${course.lessonCount} bài`} />
						</Link>
					</li>
				))}
				<li>
					<Link
						className="notebook-row"
						href={loginHrefFrom(routes.login, routes.myCourses)}
						prefetch={false}
						data-testid="learning-resume"
					>
						<LeaderRow label={courses.length > COURSE_LINES ? more : resume} end={<Arrow />} />
					</Link>
				</li>
			</ul>
		</>
	);
}

/** 2.2 for a learner: where they left off, then their courses with progress. */
function LearnerCourses({ shelf }: { shelf: LearnerShelf }) {
	const { lead, resume, all, manage } = learningPage.learner.courses;
	const lines = shelf.resume ? COURSE_LINES - 1 : COURSE_LINES;
	return (
		<>
			<p className="notebook-body">{shelf.courses.length ? lead : learningPage.courses.empty}</p>
			{shelf.resume ? (
				<p className="notebook-resume">
					<Link
						className="notebook-link notebook-message-link"
						href={shelf.resume.href}
						data-testid="course-resume"
					>
						<span className="notebook-marked">{resume}</span>
						<span className="notebook-resume-title">{shelf.resume.title}</span>
					</Link>
				</p>
			) : null}
			<ul className="notebook-rows" data-testid="learner-courses">
				{shelf.courses.slice(0, lines).map((course) => (
					<li key={course.slug}>
						<Link className="notebook-row" href={routes.learnCourse(course.slug)}>
							<LeaderRow label={course.title} end={courseState(course)} />
						</Link>
					</li>
				))}
				{shelf.courses.length > lines ? (
					<li>
						<Link className="notebook-row" href={routes.allCourses}>
							<LeaderRow label={`${all} (${shelf.courses.length})`} end={<Arrow />} />
						</Link>
					</li>
				) : null}
				{shelf.isAdmin ? (
					<li>
						<Link className="notebook-row" href={routes.admin.learnCourses}>
							<LeaderRow label={manage} end={<Arrow />} />
						</Link>
					</li>
				) : null}
			</ul>
		</>
	);
}

/**
 * Chapter 2, Học tập: the visitor's classes, the courses, and how to study here. Signed in, the
 * same spread greets the learner by name and shows their own courses (`shelf`).
 */
export default function LearningSpread({
	state,
	turnLeaf,
	courses,
	shelf,
}: {
	state: SpreadState;
	turnLeaf: (leaf: Place['leaf']) => void;
	courses: readonly OpenCourse[];
	/** Null for a guest, and for a learner until their courses are known. */
	shelf: LearnerShelf | null;
}) {
	const { lead, classes, method, closingNote, learner } = learningPage;
	const opened = useRecentClasses();
	return (
		<Spread
			chapter="learning"
			state={state}
			left={
				<>
					<ChapterHeading number={2} title="Học tập" />
					<Opening text={shelf ? `Chào ${shelf.name || 'bạn'}, ${learner.lead}` : lead} />
					<h2 className="notebook-heading">
						<span className="notebook-section">2.1</span> {classes.title}
					</h2>
					{opened?.length ? (
						<>
							<p className="notebook-body">{classes.lead}</p>
							<ul className="notebook-rows" data-testid="recent-classes">
								{opened.map((entry) => (
									<li key={entry.slug}>
										<Link className="notebook-row" href={routes.teachingPublicClass(entry.slug)}>
											<LeaderRow label={entry.title} end={entry.code} />
										</Link>
									</li>
								))}
							</ul>
						</>
					) : (
						<div data-testid="classes-empty">
							<p className="notebook-body">
								{classes.lead} {classes.empty}
							</p>
							<div className="notebook-note">
								<Handwriting text={classes.note[0]} ink="open-once" />
								<Handwriting text={classes.note[1]} ink="next-time" className="notebook-indent" />
							</div>
						</div>
					)}
					{shelf?.isAdmin ? (
						<Link className="notebook-row" href={routes.classes} data-testid="learning-teaching">
							<LeaderRow label={learner.teaching} end={<Arrow />} />
						</Link>
					) : null}
					<PageFoot chapter="learning" leaf={0} turnLeaf={turnLeaf} />
				</>
			}
			right={
				<>
					<h2 className="notebook-heading" data-title="1" tabIndex={-1}>
						<span className="notebook-section">2.2</span>{' '}
						{shelf ? learner.courses.title : learningPage.courses.title}
					</h2>
					{shelf ? <LearnerCourses shelf={shelf} /> : <OpenCourses courses={courses} />}
					<h2 className="notebook-heading">
						<span className="notebook-section">2.3</span> {method.title}
					</h2>
					<p className="notebook-body">
						{method.before}
						<span className="notebook-marked">{method.marked}</span>
						{method.after}
					</p>
					{shelf && shelf.courses.length > NOTE_COURSES ? null : (
						<div className="notebook-note notebook-closing">
							<Handwriting text={closingNote} ink="going-on" />
						</div>
					)}
					<PageFoot chapter="learning" leaf={1} turnLeaf={turnLeaf} />
				</>
			}
		/>
	);
}
