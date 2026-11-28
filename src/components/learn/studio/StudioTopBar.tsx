'use client';

import Link from 'next/link';

import { StudioIcon } from './icons';
import SaveIndicator from './SaveIndicator';
import StudioMenu, { type StudioMenuEntry } from './StudioMenu';
import type { SaveStatus } from './useStudioSaver';

export default function StudioTopBar({
	courseHref,
	title,
	published,
	status,
	error,
	retryInMs,
	issueCount,
	savedAt,
	onNavigate,
	onFlush,
	onShowIssue,
	onOpenSettings,
	onPreview,
	canPreview,
	onPublish,
	onUnpublish,
	onExportCourse,
	onExportLesson,
	onHelp,
}: {
	courseHref: string;
	title: string;
	published: boolean;
	status: SaveStatus;
	error: string | null;
	retryInMs: number | null;
	issueCount: number;
	savedAt: number | null;
	onNavigate: (href: string, event: React.MouseEvent<HTMLAnchorElement>) => void;
	onFlush: () => void;
	onShowIssue: () => void;
	onOpenSettings: () => void;
	onPreview: () => void;
	canPreview: boolean;
	onPublish: () => void;
	onUnpublish: () => void;
	onExportCourse: () => void;
	onExportLesson: () => void;
	onHelp: () => void;
}) {
	const menu: StudioMenuEntry[] = [
		{ label: 'Thông tin khóa học', icon: 'settings', onSelect: onOpenSettings },
		{ label: 'Xuất Markdown cả khóa', icon: 'download', onSelect: onExportCourse },
		{ label: 'Xuất Markdown bài đang mở', icon: 'download', onSelect: onExportLesson },
		{ label: 'Trợ giúp: cú pháp và phím tắt', icon: 'help', onSelect: onHelp },
		...(published
			? (['divider', { label: 'Chuyển về bản nháp…', onSelect: onUnpublish }] as StudioMenuEntry[])
			: []),
	];

	return (
		<header className="ln-studio__bar">
			<div className="ln-studio__bar-left">
				<Link
					href={courseHref}
					className="ln-backlink ln-studio__back"
					aria-label="← Về trang học"
					title="Về trang học"
					onClick={(event) => onNavigate(courseHref, event)}
				>
					<StudioIcon name="arrowLeft" size={16} />
					<span className="ln-studio__back-label" aria-hidden="true">
						Về trang học
					</span>
				</Link>
				<span className="ln-studio__divider" aria-hidden="true" />
				<button
					type="button"
					className="ln-studio__course"
					onClick={onOpenSettings}
					title="Sửa thông tin khóa học"
				>
					<span className="truncate">{title}</span>
					<StudioIcon name="pencil" size={14} />
				</button>
			</div>
			<div className="ln-studio__bar-right">
				<SaveIndicator
					status={status}
					error={error}
					retryInMs={retryInMs}
					issueCount={issueCount}
					savedAt={savedAt}
					onFlush={onFlush}
					onShowIssue={onShowIssue}
				/>
				<button
					type="button"
					className="ln-btn ln-btn--sm ln-studio__preview"
					onClick={onPreview}
					disabled={!canPreview}
					title="Xem như học viên"
				>
					<StudioIcon name="eye" size={15} />
					<span className="ln-studio__preview-label">Xem như học viên</span>
				</button>
				{published ? (
					<span
						className="ln-pill ln-studio__live"
						data-tone="live"
						title="Khóa học đang công khai"
					>
						<span className="ln-studio__live-dot" aria-hidden="true" />
						<span className="ln-studio__live-label">Đang công khai</span>
					</span>
				) : (
					<button type="button" className="ln-btn ln-btn--primary ln-btn--sm" onClick={onPublish}>
						Xuất bản…
					</button>
				)}
				<StudioMenu label="Thêm thao tác với khóa học" items={menu} align="end" />
			</div>
		</header>
	);
}
