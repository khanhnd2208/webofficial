import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import CourseCard from './CourseCard';
import { courseBlurb, courseFacts } from './courseFacts';

vi.mock('@/components/site/SharedArtwork', () => ({
	default: ({ children, className }: { children: React.ReactNode; className?: string }) => (
		<span className={className}>{children}</span>
	),
}));

vi.mock('next/image', () => ({
	default: ({
		src,
		alt,
		loading,
		fetchPriority,
		onError,
	}: {
		src: string | { src: string };
		alt: string;
		loading?: 'eager' | 'lazy';
		fetchPriority?: 'high' | 'low' | 'auto';
		onError?: () => void;
	}) => (
		<img
			alt={alt}
			src={typeof src === 'string' ? src : src.src}
			loading={loading}
			data-fetch-priority={fetchPriority}
			onError={onError}
		/>
	),
}));

const course = {
	slug: 'quan-tri-nhan-su-va-to-chuc-hoc-hien-dai',
	title: 'Quản trị nhân sự và tổ chức học hiện đại cho người mới bắt đầu từ những tình huống thật',
	subtitle: 'Một câu dẫn ngắn cho người mới.',
	description: 'Mô tả dài không được hiện khi đã có câu dẫn.',
	category: 'Quản trị',
	level: 'BASIC' as const,
	thumbnailUrl: '/uploads/cover.webp' as string | null,
	lessonCount: 8,
	totalMinutes: 90,
	lessonTitles: ['Bài mở đầu', 'Bài hai'],
};

const card = (preview: typeof course) => (
	<CourseCard
		slug={preview.slug}
		title={preview.title}
		blurb={courseBlurb(preview)}
		facts={courseFacts(preview)}
		thumbnailUrl={preview.thumbnailUrl}
		lessonTitles={preview.lessonTitles}
	/>
);

describe('CourseCard', () => {
	it('makes the course overview one keyboard link and keeps the syllabus separate', () => {
		render(card(course));

		const link = screen.getByRole('link', { name: /Vào khóa học/ });
		expect(link).toHaveAttribute('href', '/khoa-hoc/quan-tri-nhan-su-va-to-chuc-hoc-hien-dai');
		expect(link.className).toContain('focus-visible:outline-accent');
		expect(link).toHaveTextContent(course.title);
		expect(link).toHaveTextContent('Một câu dẫn ngắn cho người mới.');
		expect(link).not.toHaveTextContent('Mô tả dài không được hiện khi đã có câu dẫn.');
		expect(link).toHaveTextContent('Cơ bản · 8 bài · khoảng 1 giờ 30 phút');
		expect(link.querySelector('img')?.getAttribute('src')).toContain('/uploads/cover.webp');
		link.focus();
		expect(link).toHaveFocus();

		const summary = screen.getByText('Xem chương trình');
		expect(summary.className).toContain('min-h-11');
		expect(summary.className).toContain('w-full');
		expect(summary.closest('a')).toBeNull();
		expect(summary.closest('article')).toContainElement(link);
		fireEvent.click(summary);
		expect(screen.getByText('Bài mở đầu')).toBeInTheDocument();
		expect(link).toHaveAttribute('href', '/khoa-hoc/quan-tri-nhan-su-va-to-chuc-hoc-hien-dai');
	});

	it('uses the description when the subtitle is missing and artwork when the image fails', () => {
		const { rerender } = render(
			card({
				...course,
				subtitle: '  ',
				description: 'Chỉ còn phần mô tả.',
				thumbnailUrl: null,
				totalMinutes: 0,
				lessonTitles: [],
			}),
		);

		const link = screen.getByRole('link', { name: /Vào khóa học/ });
		expect(link).toHaveTextContent('Chỉ còn phần mô tả.');
		expect(link).toHaveTextContent('8 bài');
		expect(link).not.toHaveTextContent('khoảng');
		expect(screen.queryByText('Xem chương trình')).not.toBeInTheDocument();
		expect(link.querySelector('img')?.getAttribute('src') ?? '').not.toContain('/uploads/');

		rerender(
			card({ ...course, subtitle: '', description: '', thumbnailUrl: '/uploads/broken.webp' }),
		);
		const broken = screen.getByRole('link', { name: /Vào khóa học/ }).querySelector('img');
		expect(broken).not.toBeNull();
		fireEvent.error(broken!);
		expect(
			screen
				.getByRole('link', { name: /Vào khóa học/ })
				.querySelector('img')
				?.getAttribute('src') ?? '',
		).not.toContain('broken.webp');

		rerender(card({ ...course, thumbnailUrl: '/uploads/recovered.webp' }));
		expect(
			screen
				.getByRole('link', { name: /Vào khóa học/ })
				.querySelector('img')
				?.getAttribute('src'),
		).toContain('/uploads/recovered.webp');
	});
});
