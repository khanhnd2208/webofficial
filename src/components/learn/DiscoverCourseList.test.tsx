import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import DiscoverCourseList, { type DiscoverCoursePreview } from './DiscoverCourseList';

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

const course: DiscoverCoursePreview = {
	slug: 'quan-tri-nhan-su-va-to-chuc-hoc-hien-dai',
	title: 'Quản trị nhân sự và tổ chức học hiện đại cho người mới bắt đầu từ những tình huống thật',
	subtitle: 'Một câu dẫn ngắn cho người mới.',
	description: 'Mô tả dài không được hiện khi đã có câu dẫn.',
	category: 'Quản trị',
	level: 'BASIC',
	thumbnailUrl: '/uploads/cover.webp',
	lessonCount: 8,
	totalMinutes: 90,
	lessonTitles: ['Bài mở đầu', 'Bài hai'],
};

describe('DiscoverCourseList', () => {
	it('makes the course overview one keyboard link and keeps the syllabus separate', () => {
		render(<DiscoverCourseList courses={[course]} />);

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
			<DiscoverCourseList
				courses={[
					{
						...course,
						subtitle: '  ',
						description: 'Chỉ còn phần mô tả.',
						thumbnailUrl: null,
						totalMinutes: 0,
						lessonTitles: [],
					},
				]}
			/>,
		);

		const link = screen.getByRole('link', { name: /Vào khóa học/ });
		expect(link).toHaveTextContent('Chỉ còn phần mô tả.');
		expect(link).toHaveTextContent('8 bài');
		expect(link).not.toHaveTextContent('khoảng');
		expect(screen.queryByText('Xem chương trình')).not.toBeInTheDocument();
		expect(link.querySelector('img')?.getAttribute('src') ?? '').not.toContain('/uploads/');

		rerender(
			<DiscoverCourseList
				courses={[
					{ ...course, subtitle: '', description: '', thumbnailUrl: '/uploads/broken.webp' },
				]}
			/>,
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

		rerender(
			<DiscoverCourseList courses={[{ ...course, thumbnailUrl: '/uploads/recovered.webp' }]} />,
		);
		expect(
			screen
				.getByRole('link', { name: /Vào khóa học/ })
				.querySelector('img')
				?.getAttribute('src'),
		).toContain('/uploads/recovered.webp');
	});

	it('eagerly loads above-the-fold course thumbnails and lazily loads later ones', () => {
		const four = [0, 1, 2, 3].map((index) => ({
			...course,
			slug: `course-${index}`,
			title: `Khóa học ${index + 1}`,
		}));
		const { container } = render(<DiscoverCourseList courses={four} />);
		const imgs = Array.from(container.querySelectorAll('img'));
		expect(imgs).toHaveLength(4);
		expect(imgs[0]).toHaveAttribute('loading', 'eager');
		expect(imgs[0]).toHaveAttribute('data-fetch-priority', 'high');
		expect(imgs[1]).toHaveAttribute('loading', 'eager');
		expect(imgs[2]).toHaveAttribute('loading', 'eager');
		expect(imgs[3]).toHaveAttribute('loading', 'lazy');
	});

	it('switches between single-course feature spread and multi-course editorial grid', () => {
		const { rerender } = render(<DiscoverCourseList courses={[course]} />);
		const single = screen.getByTestId('course-card');
		expect(single).toHaveAttribute('data-layout', 'feature');
		expect(single).toHaveTextContent('01');

		rerender(
			<DiscoverCourseList
				courses={[course, { ...course, slug: 'second-course', title: 'Khóa học thứ hai' }]}
			/>,
		);
		const cards = screen.getAllByTestId('course-card');
		expect(cards).toHaveLength(2);
		expect(cards[0]).toHaveAttribute('data-layout', 'grid');
		expect(cards[0]).toHaveTextContent('01');
		expect(cards[1]).toHaveAttribute('data-layout', 'grid');
		expect(cards[1]).toHaveTextContent('02');
	});

	it('shows the empty catalog without a course link', () => {
		render(<DiscoverCourseList courses={[]} />);
		expect(
			screen.getByRole('heading', { name: 'Hiện chưa có khóa học nào đang mở' }),
		).toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Vào Lớp học/ })).toHaveAttribute('href', '/lop');
		expect(screen.getByRole('link', { name: /Gửi lời nhắn/ })).toHaveAttribute(
			'href',
			'/ve-toi#contact-form',
		);
		expect(screen.queryByRole('link', { name: /Vào khóa học/ })).not.toBeInTheDocument();
	});
});
