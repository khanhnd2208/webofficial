import Link from 'next/link';

import { routes } from '@/config/routes';

import LearnCourseThumb from './LearnCourseThumb';
import { LearnIcon } from './LearnIcon';

export interface CourseCardProgress {
	percent: number;
	/** "Đang học", "Đã hoàn thành" … */
	label: string;
}

/**
 * Editorial course entry on /khoa-hoc, for guests and signed-in learners alike:
 * framed cover plate, folio index, serif title, blurb, facts, progress or entry link,
 * and an expandable syllabus hairline below. No rounded SaaS card box.
 */
export default function CourseCard({
	slug,
	title,
	blurb,
	facts,
	thumbnailUrl,
	progress,
	lessonTitles = [],
	indexLabel,
	layout = 'grid',
	imageLoading,
	imageFetchPriority,
}: {
	slug: string;
	title: string;
	blurb: string;
	facts: string[];
	thumbnailUrl: string | null;
	progress?: CourseCardProgress | null;
	lessonTitles?: string[];
	indexLabel?: string;
	/** 'grid' stacks cover over copy inside a 2-column grid; 'feature' spreads a single course horizontally. */
	layout?: 'grid' | 'feature';
	imageLoading?: 'eager' | 'lazy';
	imageFetchPriority?: 'high' | 'low' | 'auto';
}) {
	const isFeature = layout === 'feature';

	return (
		<article
			className="flex flex-col border-t border-hairline pt-6"
			data-testid="course-card"
			data-layout={layout}
		>
			<Link
				href={routes.learnCourse(slug)}
				className={`group rounded-lg outline-none transition-colors duration-(--dur-1) ease-(--ease-out) focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent ${
					isFeature
						? 'grid grid-cols-1 items-start gap-6 md:grid-cols-12 md:gap-8'
						: 'flex flex-1 flex-col gap-4'
				}`}
			>
				<span
					className={`course-card-media relative block aspect-video w-full overflow-hidden rounded-lg border border-hairline bg-paper ${
						isFeature ? 'md:col-span-5' : ''
					}`}
				>
					<LearnCourseThumb
						slug={slug}
						thumbnailUrl={thumbnailUrl}
						loading={imageLoading}
						fetchPriority={imageFetchPriority}
					/>
				</span>

				<span
					className={`flex min-w-0 flex-1 flex-col ${isFeature ? 'md:col-span-7 md:py-1' : ''}`}
				>
					{indexLabel || facts.length ? (
						<span className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-footnote text-ink-secondary">
							{indexLabel ? (
								<span className="font-semibold tabular-nums text-accent">{indexLabel}</span>
							) : null}
							{indexLabel && facts.length ? (
								<span aria-hidden="true" className="opacity-50">
									·
								</span>
							) : null}
							{facts.length ? <span>{facts.join(' · ')}</span> : null}
						</span>
					) : null}

					<h2 className="mt-2 font-display text-title-2 leading-tight tracking-tight text-ink transition-colors duration-(--dur-1) ease-(--ease-out) group-hover:text-accent break-words">
						{title}
					</h2>

					{blurb ? (
						<span className="mt-2 line-clamp-2 block text-subhead leading-relaxed text-ink-secondary">
							{blurb}
						</span>
					) : null}

					{progress ? (
						<span className="mt-auto flex items-center gap-3 pt-4 text-footnote text-ink-secondary">
							<span
								className="h-1 w-full max-w-44 overflow-hidden rounded-full bg-hairline"
								aria-hidden="true"
							>
								<span
									className="block h-full rounded-full bg-accent"
									style={{ width: `${progress.percent}%` }}
								/>
							</span>
							<span className="shrink-0 tabular-nums">
								{progress.label} · {progress.percent}%
							</span>
						</span>
					) : (
						<span className="mt-auto inline-flex items-center gap-2 pt-4 text-subhead font-medium text-ink transition-colors duration-(--dur-1) ease-(--ease-out) group-hover:text-accent">
							<span className="border-b border-hairline pb-0.5 transition-colors duration-(--dur-1) ease-(--ease-out) group-hover:border-accent">
								Vào khóa học
							</span>
							<span
								aria-hidden="true"
								className="text-accent transition-transform duration-(--dur-1) ease-(--ease-out) group-hover:translate-x-1"
							>
								→
							</span>
						</span>
					)}
				</span>
			</Link>

			{lessonTitles.length ? (
				<div className="mt-5 border-t border-hairline/80 pt-1">
					<details className="text-subhead">
						<summary className="ln-syllabus-toggle flex min-h-11 w-full cursor-pointer list-none items-center gap-2 rounded-md py-2.5 text-footnote font-medium text-ink-secondary transition-colors duration-(--dur-1) ease-(--ease-out) hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">
							<span className="ln-syllabus-toggle__icon text-accent" aria-hidden="true">
								<LearnIcon name="chevronDown" size={16} />
							</span>
							Xem chương trình
						</summary>
						<ol className="mt-1 space-y-1.5 pb-3 pl-5 text-subhead leading-relaxed text-ink-secondary">
							{lessonTitles.map((lesson, index) => (
								<li key={`${index}-${lesson}`} className="list-decimal break-words">
									{lesson}
								</li>
							))}
						</ol>
					</details>
				</div>
			) : null}
		</article>
	);
}
