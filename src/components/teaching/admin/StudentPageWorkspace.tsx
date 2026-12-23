'use client';

import { useState } from 'react';
import type {
	TeachingAttendanceBoardConfig,
	TeachingPublicPageConfig,
} from '@/features/teaching/types';
import { routes } from '@/config/routes';
import { useTeachingReadOnly } from '../TeachingAccess';
import { StudentClassIntro } from '../public/StudentClassIntro';
import { PublicPageEditor } from './PublicPageEditor';
import { AttendanceBoardPanel } from './AttendanceBoardPanel';

export function StudentPageWorkspace({
	page,
	board,
}: {
	page?: TeachingPublicPageConfig;
	board: TeachingAttendanceBoardConfig;
}) {
	const readOnly = useTeachingReadOnly();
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
			{page && readOnly ? (
				<section className="mc-surface p-4 sm:p-5">
					<h2 className="mb-3 text-sm font-semibold text-ink">Nội dung trang sinh viên</h2>
					{page.class.publicSummary ||
					page.class.publicDescription ||
					page.class.publicAnnouncement ||
					page.links.length ? null : (
						<p className="text-sm text-ink-secondary">Lớp này chưa có nội dung giới thiệu.</p>
					)}
					<StudentClassIntro
						summary={page.class.publicSummary}
						description={page.class.publicDescription}
						announcement={page.class.publicAnnouncement}
						links={page.links}
					/>
				</section>
			) : page ? (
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
