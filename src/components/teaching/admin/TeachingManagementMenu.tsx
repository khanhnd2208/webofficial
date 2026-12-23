'use client';

import Link from 'next/link';
import { useState } from 'react';

import { McIcon, type McIconName } from '@/components/workspace/ui';
import { TeachingPopover } from '@/components/teaching/TeachingPopover';
import { Sheet } from '@/components/ui/Dialog';
import { routes } from '@/config/routes';

import { teachingSoftNavProps, useTeachingWorkspacePending } from './TeachingWorkspacePending';
import { useTeachingAdmin } from '@/components/teaching/TeachingAccess';

type ManagementItem = {
	value: 'students' | 'setup' | 'share';
	label: string;
	description: string;
	icon: McIconName;
};

const ITEMS: ManagementItem[] = [
	{
		value: 'setup',
		label: 'Thiết lập',
		description: 'Thông tin lớp và buổi học',
		icon: 'settings',
	},
	{
		value: 'share',
		label: 'Trang sinh viên',
		description: 'Nội dung, đường dẫn và quyền xem',
		icon: 'visibility',
	},
];

export function TeachingManagementMenu({
	classId,
	activeTab,
	publicPath,
}: {
	classId: string;
	activeTab?: string;
	publicPath?: string | null;
}) {
	const [mobileOpen, setMobileOpen] = useState(false);
	const isAdmin = useTeachingAdmin();
	const pending = useTeachingWorkspacePending();
	const hrefFor = (value: ManagementItem['value']) =>
		routes.mySpaceTeachingClassTab(classId, value);

	function renderItems(mobile: boolean) {
		const rowClass = mobile
			? 'teaching-management-item teaching-management-item-mobile min-h-11'
			: 'teaching-management-item min-h-11';
		return (
			<>
				{ITEMS.filter((item) => isAdmin || item.value !== 'setup').map((item) => {
					const href = hrefFor(item.value);
					const softProps = teachingSoftNavProps(href, pending?.navigate);
					return (
						<Link
							key={item.value}
							href={href}
							className={rowClass}
							aria-current={activeTab === item.value ? 'page' : undefined}
							onClick={(event) => {
								if (mobile) setMobileOpen(false);
								softProps.onClick?.(event);
							}}
						>
							<span className="flex min-w-0 items-center gap-3">
								<McIcon name={item.icon} size={18} className="shrink-0 text-ink-secondary" />
								<span className="min-w-0">
									<span className="block text-sm font-semibold text-ink">{item.label}</span>
									<span className="mt-0.5 block text-xs text-ink-secondary">
										{item.description}
									</span>
								</span>
							</span>
							{activeTab === item.value ? (
								<McIcon name="check" size={16} className="shrink-0 text-accent" />
							) : null}
						</Link>
					);
				})}
				<a href={`/api/admin/teaching/classes/${classId}/export`} className={rowClass}>
					<span className="flex min-w-0 items-center gap-3">
						<McIcon name="download" size={18} className="shrink-0 text-ink-secondary" />
						<span className="min-w-0">
							<span className="block text-sm font-semibold text-ink">Xuất sổ điểm chi tiết</span>
							<span className="mt-0.5 block text-xs text-ink-secondary">
								Tải danh sách và điểm về máy
							</span>
						</span>
					</span>
				</a>
				{publicPath ? (
					<Link href={publicPath} target="_blank" className={rowClass}>
						<span className="flex min-w-0 items-center gap-3">
							<McIcon name="open_in_new" size={18} className="shrink-0 text-ink-secondary" />
							<span className="min-w-0">
								<span className="block text-sm font-semibold text-ink">Mở trang công khai</span>
								<span className="mt-0.5 block text-xs text-ink-secondary">Xem như sinh viên</span>
							</span>
						</span>
					</Link>
				) : null}
			</>
		);
	}

	const isManagementTab = activeTab === 'setup' || activeTab === 'share';

	return (
		<>
			<div className="teaching-management-desktop hidden md:block">
				<TeachingPopover
					ariaLabel="Quản lý lớp"
					trigger={({ open, toggle, triggerRef, triggerProps }) => (
						<button
							ref={triggerRef}
							className="teaching-icon-button min-h-11"
							data-active={isManagementTab || open ? 'true' : undefined}
							{...triggerProps}
							onClick={toggle}
						>
							<McIcon name="settings" size={16} />
							<span>Quản lý</span>
							<span className="sr-only">{open ? 'Đóng menu quản lý' : 'Mở menu quản lý'}</span>
						</button>
					)}
				>
					<div className="w-72">{renderItems(false)}</div>
				</TeachingPopover>
			</div>
			<div className="teaching-management-mobile md:hidden">
				<button
					type="button"
					className="teaching-icon-button teaching-management-mobile-trigger min-h-11 min-w-11"
					data-active={isManagementTab ? 'true' : undefined}
					onClick={() => setMobileOpen(true)}
					aria-label="Mở menu quản lý"
					title="Quản lý"
				>
					<McIcon name="settings" size={18} />
					<span>Quản lý</span>
				</button>
			</div>
			<Sheet
				open={mobileOpen}
				onClose={() => setMobileOpen(false)}
				title="Quản lý lớp"
				side="bottom"
			>
				<div className="grid gap-1.5">{renderItems(true)}</div>
			</Sheet>
		</>
	);
}
