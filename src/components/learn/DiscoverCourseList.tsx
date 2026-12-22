import Link from 'next/link';

import SpotIllustration from '@/components/site/SpotIllustration';
import { routes } from '@/config/routes';
import { formatMinutes } from '@/features/learn/format';
import { LEARN_LEVEL_LABELS, type LearnLevel } from '@/features/learn/types';

import CourseCard from './CourseCard';

export interface DiscoverCoursePreview {
	slug: string;
	title: string;
	subtitle: string;
	description: string;
	category: string;
	level: LearnLevel;
	thumbnailUrl: string | null;
	lessonCount: number;
	totalMinutes: number;
	lessonTitles: string[];
}

export function courseBlurb(course: { subtitle: string; description: string }) {
	return course.subtitle.trim() || course.description.trim();
}

/** Level · category · lesson count · length, skipping whatever is missing. */
export function courseFacts(course: {
	title?: string;
	level: LearnLevel;
	category: string;
	lessonCount: number;
	totalMinutes: number;
}) {
	const category = course.category.trim();
	// "HRM — Quản trị nhân lực" already says HRM; repeating it in the facts is noise.
	const named = category && course.title?.toLowerCase().includes(category.toLowerCase());
	return [
		LEARN_LEVEL_LABELS[course.level],
		named ? '' : category,
		`${course.lessonCount} bài`,
		course.totalMinutes > 0 ? `khoảng ${formatMinutes(course.totalMinutes)}` : '',
	].filter(Boolean);
}

/** The guest view of /khoa-hoc: every published course, with its syllabus one tap away. */
export default function DiscoverCourseList({ courses }: { courses: DiscoverCoursePreview[] }) {
	if (!courses.length) {
		return (
			<section className="mx-auto max-w-xl py-16 text-center">
				<SpotIllustration variant="empty" size={144} className="mx-auto" />
				<h2 className="mt-7 font-display text-title-1">Hiện chưa có khóa học nào đang mở</h2>
				<p className="mt-3 text-body leading-relaxed text-ink-secondary">
					Khi có khóa mới, chương trình sẽ hiện ở đây. Nếu bạn đang học một lớp của tôi, hãy vào mục
					Lớp học.
				</p>
				<div className="mt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-2">
					<Link href={routes.classes} className="editorial-text-link">
						<span>Vào Lớp học</span>
						<span aria-hidden="true" className="text-accent">
							→
						</span>
					</Link>
					<Link href={`${routes.contact}#contact-form`} className="editorial-text-link">
						<span>Gửi lời nhắn</span>
						<span aria-hidden="true" className="text-accent">
							→
						</span>
					</Link>
				</div>
			</section>
		);
	}
	const layout = courses.length === 1 ? 'feature' : 'grid';
	return (
		<section
			aria-label="Các khóa học"
			className={
				layout === 'grid'
					? 'mt-8 grid grid-cols-1 gap-x-10 gap-y-10 md:grid-cols-2'
					: 'mt-8 flex flex-col gap-8'
			}
		>
			{courses.map((course, index) => (
				<CourseCard
					key={course.slug}
					slug={course.slug}
					title={course.title}
					blurb={courseBlurb(course)}
					facts={courseFacts(course)}
					thumbnailUrl={course.thumbnailUrl}
					lessonTitles={course.lessonTitles}
					indexLabel={String(index + 1).padStart(2, '0')}
					layout={layout}
					imageLoading={index < 3 ? 'eager' : 'lazy'}
					imageFetchPriority={index === 0 ? 'high' : undefined}
				/>
			))}
		</section>
	);
}
