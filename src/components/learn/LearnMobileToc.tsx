'use client';

import { useRef } from 'react';

import type { ReadingHeading } from '@/features/learn/outline';

import { LearnIcon } from './LearnIcon';

/**
 * Compact mobile/tablet table of contents for a reading section.
 * Uses native <details> so it remains usable without JavaScript, and collapses
 * after selecting a heading so the reader lands straight on the target passage.
 */
export default function LearnMobileToc({ headings }: { headings: ReadingHeading[] }) {
	const detailsRef = useRef<HTMLDetailsElement>(null);

	if (headings.length < 3) return null;

	return (
		<details ref={detailsRef} className="ln-toc">
			<summary className="ln-toc__summary">
				<span>Trong mục này</span>
				<span className="ln-toc__count tabular-nums">({headings.length})</span>
				<span className="ln-toc__chevron" aria-hidden="true">
					<LearnIcon name="chevronDown" size={16} />
				</span>
			</summary>
			<ol className="ln-toc__list">
				{headings.map((heading) => (
					<li key={heading.id} data-level={heading.level}>
						<a
							href={`#${heading.id}`}
							onClick={() => {
								if (detailsRef.current) detailsRef.current.open = false;
							}}
						>
							{heading.text}
						</a>
					</li>
				))}
			</ol>
		</details>
	);
}
