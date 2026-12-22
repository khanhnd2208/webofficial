'use client';

import Link from 'next/link';
import { useMemo } from 'react';

import { McIcon } from '@/components/workspace/ui';
import { TeachingPopover } from '@/components/teaching/TeachingPopover';
import { routes } from '@/config/routes';

import type { TeachingWorkspaceTab } from './teachingWorkspaceTab';

export type TeachingClassSwitchOption = {
	id: string;
	courseId: string;
	courseCode: string;
	courseName: string;
	classCode: string | null;
	groupNo: string;
	term: string;
};

export function TeachingClassSwitcher({
	currentClassId,
	activeTab,
	classes,
}: {
	currentClassId: string;
	activeTab: TeachingWorkspaceTab;
	classes: TeachingClassSwitchOption[];
}) {
	const grouped = useMemo(() => {
		const map = new Map<
			string,
			{ courseCode: string; courseName: string; items: TeachingClassSwitchOption[] }
		>();
		for (const item of classes) {
			const existing = map.get(item.courseId);
			if (existing) {
				existing.items.push(item);
			} else {
				map.set(item.courseId, {
					courseCode: item.courseCode,
					courseName: item.courseName,
					items: [item],
				});
			}
		}
		return Array.from(map.values());
	}, [classes]);

	if (classes.length <= 1) return null;

	return (
		<div className="hidden sm:block">
			<TeachingPopover
				ariaLabel="Chuyển nhanh sang lớp khác"
				trigger={({ open, toggle, triggerRef, triggerProps }) => (
					<button
						ref={triggerRef}
						className="teaching-icon-button min-h-11"
						{...triggerProps}
						data-active={open ? 'true' : undefined}
						onClick={toggle}
						title="Chuyển nhanh sang lớp đang dạy khác"
					>
						<McIcon name="unfold_more" size={16} />
						<span className="hidden lg:inline">Đổi lớp</span>
					</button>
				)}
			>
				<div className="w-80 max-h-[65svh] overflow-y-auto p-1">
					<p className="px-2.5 py-1.5 text-xs font-semibold text-ink-secondary">
						Chuyển nhanh lớp đang dạy
					</p>
					<div className="space-y-2">
						{grouped.map((group) => (
							<div key={group.courseCode}>
								<p className="px-2.5 py-1 text-xs font-bold text-accent">
									{group.courseCode} · {group.courseName}
								</p>
								<div className="space-y-0.5">
									{group.items.map((item) => {
										const isCurrent = item.id === currentClassId;
										const code = item.classCode ?? item.groupNo;
										return (
											<Link
												key={item.id}
												href={routes.mySpaceTeachingClassTab(item.id, activeTab)}
												aria-current={isCurrent ? 'page' : undefined}
												className={`flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors ${
													isCurrent
														? 'bg-accent-subtle font-semibold text-accent'
														: 'text-ink hover:bg-surface-hover'
												}`}
											>
												<span className="min-w-0">
													<span className="block truncate font-semibold">Lớp {code}</span>
													<span className="block truncate text-ink-secondary">{item.term}</span>
												</span>
												{isCurrent ? (
													<McIcon name="check" size={15} className="shrink-0 text-accent" />
												) : null}
											</Link>
										);
									})}
								</div>
							</div>
						))}
					</div>
				</div>
			</TeachingPopover>
		</div>
	);
}
