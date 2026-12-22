import Link from 'next/link';

import { useRecentClasses } from '@/components/site/RecentClasses';
import { routes } from '@/config/routes';
import { learningPage } from '@/content/publicMarketing';
import { loginHrefFrom } from '@/lib/auth/returnPosition';

import type { Place } from './pageTurn';
import {
	ChapterHeading,
	Handwriting,
	LeaderRow,
	PageFoot,
	Spread,
	type SpreadState,
} from './Spread';

export interface OpenCourse {
	slug: string;
	title: string;
	lessonCount: number;
}

/** As many courses as the page has room for beside the rest. */
const COURSE_LINES = 4;

/** Chapter 2, Học tập: the visitor's classes, the open courses, and how to study here. */
export default function LearningSpread({
	state,
	turnLeaf,
	courses,
}: {
	state: SpreadState;
	turnLeaf: (leaf: Place['leaf']) => void;
	courses: readonly OpenCourse[];
}) {
	const { lead, classes, courses: selfPaced, method, closingNote } = learningPage;
	const opened = useRecentClasses();
	// Also where a signed-in learner's own courses are; the login page sends them straight on.
	const signedInCourses = loginHrefFrom(routes.login, routes.myCourses);
	return (
		<Spread
			chapter="learning"
			state={state}
			left={
				<>
					<ChapterHeading number={2} title="Học tập" />
					<p className="notebook-body notebook-opening">
						<span className="sr-only">{lead}</span>
						<span aria-hidden="true">
							<span className="notebook-dropcap">{lead[0]}</span>
							{lead.slice(1)}
						</span>
					</p>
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
					<PageFoot chapter="learning" leaf={0} turnLeaf={turnLeaf} />
				</>
			}
			right={
				<>
					<h2 className="notebook-heading" data-title="1" tabIndex={-1}>
						<span className="notebook-section">2.2</span> {selfPaced.title}
					</h2>
					<p className="notebook-body">{courses.length ? selfPaced.lead : selfPaced.empty}</p>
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
								href={signedInCourses}
								prefetch={false}
								data-testid="learning-resume"
							>
								<LeaderRow
									label={courses.length > COURSE_LINES ? selfPaced.more : selfPaced.resume}
									end={<span className="notebook-row-arrow">→</span>}
								/>
							</Link>
						</li>
					</ul>
					<h2 className="notebook-heading">
						<span className="notebook-section">2.3</span> {method.title}
					</h2>
					<p className="notebook-body">
						{method.before}
						<span className="notebook-marked">{method.marked}</span>
						{method.after}
					</p>
					<div className="notebook-note notebook-closing">
						<Handwriting text={closingNote} ink="going-on" />
					</div>
					<PageFoot chapter="learning" leaf={1} turnLeaf={turnLeaf} />
				</>
			}
		/>
	);
}
