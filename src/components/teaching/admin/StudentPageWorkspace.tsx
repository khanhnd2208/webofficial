'use client';

import { useState } from 'react';
import type {
	TeachingAttendanceBoardConfig,
	TeachingPublicPageConfig,
} from '@/features/teaching/types';
import { routes } from '@/config/routes';
import { PublicPageEditor } from './PublicPageEditor';
import { AttendanceBoardPanel } from './AttendanceBoardPanel';

export function StudentPageWorkspace({
	page,
	board,
}: {
	page?: TeachingPublicPageConfig;
	board: TeachingAttendanceBoardConfig;
}) {
	const [savedClass, setSavedClass] = useState(page?.class ?? board.class);
	const savedPublicPath = savedClass.publicSlug
		? routes.teachingPublicClass(savedClass.publicSlug)
		: null;

	return (
		<div className="min-w-0 space-y-5">
			<AttendanceBoardPanel
				initial={board}
				publicPath={savedPublicPath}
				onSaved={(updated) => setSavedClass(updated.class)}
			/>
			{page ? (
				<PublicPageEditor
					initial={page}
					savedClass={savedClass}
					hideTopBanner
					onSaved={(updated) => setSavedClass(updated.class)}
				/>
			) : null}
		</div>
	);
}
