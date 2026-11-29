'use client';

import Image from 'next/image';
import { useState } from 'react';

import { learnCourseThumbnailSrc } from '@/features/learn/thumbnail';

import CourseArtwork from './CourseArtwork';

const SIZES = '(max-width: 767px) calc(100vw - 40px), 490px';

/** Saved cover, or the default artwork when the course has none or the file fails to load. */
export default function LearnCourseThumb({
	slug,
	thumbnailUrl,
	loading,
	fetchPriority,
}: {
	slug: string;
	thumbnailUrl: string | null;
	loading?: 'eager' | 'lazy';
	fetchPriority?: 'high' | 'low' | 'auto';
}) {
	const src = learnCourseThumbnailSrc(thumbnailUrl);
	const [failedSrc, setFailedSrc] = useState<string | null>(null);

	if (!src || failedSrc === src) {
		return (
			<CourseArtwork
				slug={slug}
				fill
				sizes={SIZES}
				loading={loading}
				fetchPriority={fetchPriority}
			/>
		);
	}

	return (
		<span className="absolute inset-0 block overflow-hidden">
			<Image
				src={src}
				alt=""
				fill
				sizes={SIZES}
				loading={loading}
				fetchPriority={fetchPriority}
				className="object-cover"
				onError={() => setFailedSrc(src)}
			/>
		</span>
	);
}
