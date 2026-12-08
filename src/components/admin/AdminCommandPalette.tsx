'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Icon, type IconName } from '@/components/ui/Icon';
import { ADMIN_NAV_GROUPS, ARCHIVE_NAV_GROUPS } from '@/config/adminNavigation';
import { routes } from '@/config/routes';

import styles from './AdminWorkspace.module.css';

type PaletteEntry = {
	id: string;
	group: string;
	label: string;
	description?: string;
	keywords?: string;
	icon: IconName;
	href?: string;
	external?: boolean;
	action?: () => void;
};

function normalizeFold(value: string): string {
	return value
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/đ/g, 'd')
		.replace(/Đ/g, 'd')
		.toLowerCase();
}

export function AdminCommandPalette({
	open,
	onClose,
	onToggleSidebar,
	sidebarCollapsed = false,
	newInquiries = 0,
}: {
	open: boolean;
	onClose: () => void;
	onToggleSidebar?: () => void;
	sidebarCollapsed?: boolean;
	newInquiries?: number;
}) {
	const router = useRouter();
	const [query, setQuery] = useState('');
	const [activeIndex, setActiveIndex] = useState(0);
	const inputRef = useRef<HTMLInputElement>(null);

	const entries = useMemo<PaletteEntry[]>(() => {
		const primary: PaletteEntry[] = [
			{
				id: 'home',
				group: 'Điều hướng chính',
				label: 'Tổng quan',
				description: 'Hàng đợi liên hệ, lớp đang dạy và nhịp học tập',
				keywords: 'overview dashboard home',
				icon: 'dashboard',
				href: routes.admin.home,
			},
			...ADMIN_NAV_GROUPS.flatMap((group) =>
				group.items
					.filter((item) => !item.leavesAdmin)
					.map((item) => ({
						id: `main-${item.href}`,
						group: 'Điều hướng chính',
						label: item.label,
						description: group.group,
						icon: item.icon,
						href: item.href,
					})),
			),
		];

		const outside: PaletteEntry[] = [
			...ADMIN_NAV_GROUPS.flatMap((group) =>
				group.items
					.filter((item) => item.leavesAdmin)
					.map((item) => ({
						id: `outside-${item.href}`,
						group: 'Không gian ngoài Admin',
						label: item.label,
						description: 'Mở workspace riêng',
						icon: item.icon,
						href: item.href,
					})),
			),
			{
				id: 'site-toc',
				group: 'Không gian ngoài Admin',
				label: 'Xem website',
				description: 'Mở trang công khai của website',
				keywords: 'public site website trang chu muc luc',
				icon: 'toc',
				href: routes.home,
			},
		];

		const quick: PaletteEntry[] = [];
		if (newInquiries > 0) {
			quick.push({
				id: 'quick-new-inquiries',
				group: 'Thao tác nhanh',
				label: `Mở ${newInquiries.toLocaleString('vi-VN')} liên hệ mới`,
				description: 'Lọc sẵn trạng thái Mới trong Hộp thư liên hệ',
				keywords: 'inbox new unread lien he moi',
				icon: 'inbox',
				href: `${routes.admin.inquiries}?status=NEW`,
			});
		}
		if (onToggleSidebar) {
			quick.push({
				id: 'quick-toggle-sidebar',
				group: 'Thao tác nhanh',
				label: sidebarCollapsed ? 'Mở rộng sidebar' : 'Thu gọn sidebar',
				description: 'Phím tắt [ hoặc ⌘B',
				keywords: 'sidebar collapse expand menu',
				icon: 'sidebar',
				action: onToggleSidebar,
			});
		}

		const archived: PaletteEntry[] = [
			{
				id: 'archive-hub',
				group: 'Kho lưu trữ',
				label: 'Kho lưu trữ',
				description: 'Danh mục các module đã ngừng dùng hằng ngày',
				keywords: 'archive luu tru',
				icon: 'archive',
				href: routes.admin.archive,
			},
			...ARCHIVE_NAV_GROUPS.flatMap((group) =>
				group.items.map((item) => ({
					id: `archive-${item.href}`,
					group: 'Kho lưu trữ',
					label: item.label,
					description: `Lưu trữ · ${group.group}`,
					icon: item.icon,
					href: item.href,
				})),
			),
		];

		return [...quick, ...primary, ...outside, ...archived];
	}, [newInquiries, onToggleSidebar, sidebarCollapsed]);

	const filtered = useMemo(() => {
		const needle = normalizeFold(query.trim());
		if (!needle) return entries;
		return entries.filter((entry) => {
			const hay = normalizeFold(
				`${entry.label} ${entry.description ?? ''} ${entry.group} ${entry.keywords ?? ''}`,
			);
			return hay.includes(needle);
		});
	}, [entries, query]);

	const safeActiveIndex = filtered.length > 0 ? Math.min(activeIndex, filtered.length - 1) : 0;

	const grouped = useMemo(() => {
		const groups: Array<{ name: string; items: Array<{ entry: PaletteEntry; index: number }> }> =
			[];
		filtered.forEach((entry, index) => {
			const existing = groups.find((g) => g.name === entry.group);
			if (existing) existing.items.push({ entry, index });
			else groups.push({ name: entry.group, items: [{ entry, index }] });
		});
		return groups;
	}, [filtered]);

	useEffect(() => {
		if (!open) return;
		const prevOverflow = document.body.style.overflow;
		document.body.style.overflow = 'hidden';
		const frame = window.requestAnimationFrame(() => inputRef.current?.focus());
		return () => {
			window.cancelAnimationFrame(frame);
			document.body.style.overflow = prevOverflow;
		};
	}, [open]);

	if (!open) return null;

	function execute(entry: PaletteEntry) {
		onClose();
		setQuery('');
		setActiveIndex(0);
		if (entry.action) {
			entry.action();
			return;
		}
		if (entry.href) {
			router.push(entry.href);
		}
	}

	function handleKeyDown(event: React.KeyboardEvent) {
		if (event.key === 'Escape') {
			event.preventDefault();
			onClose();
			return;
		}
		if (event.key === 'ArrowDown') {
			event.preventDefault();
			if (filtered.length > 0) setActiveIndex((prev) => (prev + 1) % filtered.length);
			return;
		}
		if (event.key === 'ArrowUp') {
			event.preventDefault();
			if (filtered.length > 0) {
				setActiveIndex((prev) => (prev - 1 + filtered.length) % filtered.length);
			}
			return;
		}
		if (event.key === 'Enter' && filtered[safeActiveIndex]) {
			event.preventDefault();
			execute(filtered[safeActiveIndex]!);
		}
	}

	return (
		<div className={styles.paletteLayer} role="presentation">
			<button
				type="button"
				className={styles.paletteScrim}
				aria-label="Đóng tìm nhanh"
				onClick={onClose}
			/>
			<div
				role="dialog"
				aria-modal="true"
				aria-label="Tìm nhanh trong quản trị"
				data-testid="admin-command-palette"
				className={styles.paletteDialog}
				onKeyDown={handleKeyDown}
			>
				<div className={styles.paletteInputRow}>
					<Icon name="search" size={16} />
					<input
						ref={inputRef}
						type="text"
						value={query}
						onChange={(event) => {
							setQuery(event.target.value);
							setActiveIndex(0);
						}}
						placeholder="Tìm trang quản trị, kho lưu trữ hoặc thao tác…"
						aria-label="Tìm trang quản trị"
						className={styles.paletteInput}
					/>
					<kbd className={styles.kbd}>Esc</kbd>
				</div>

				<div className={styles.paletteList} role="listbox" aria-label="Kết quả tìm nhanh">
					{grouped.length === 0 ? (
						<p className={styles.paletteEmpty}>
							Không tìm thấy mục phù hợp với &ldquo;{query}&rdquo;.
						</p>
					) : (
						grouped.map((group) => (
							<div key={group.name}>
								<p className={styles.paletteGroupLabel}>{group.name}</p>
								{group.items.map(({ entry, index }) => (
									<button
										key={entry.id}
										type="button"
										role="option"
										aria-selected={index === safeActiveIndex}
										data-active={index === safeActiveIndex}
										className={styles.paletteItem}
										onMouseEnter={() => setActiveIndex(index)}
										onClick={() => execute(entry)}
									>
										<Icon name={entry.icon} size={16} className={styles.paletteItemIcon} />
										<span className={styles.paletteItemMain}>
											<span className={styles.paletteItemTitle}>{entry.label}</span>
											{entry.description ? (
												<span className={styles.paletteItemSub}>{entry.description}</span>
											) : null}
										</span>
										{entry.external ? <Icon name="open_in_new" size={14} /> : null}
									</button>
								))}
							</div>
						))
					)}
				</div>

				<div className={styles.paletteFooter}>
					<div className={styles.paletteHints}>
						<span className={styles.paletteHint}>
							<kbd className={styles.kbd}>↑</kbd>
							<kbd className={styles.kbd}>↓</kbd> Di chuyển
						</span>
						<span className={styles.paletteHint}>
							<kbd className={styles.kbd}>↵</kbd> Mở
						</span>
					</div>
					<span>{filtered.length} mục</span>
				</div>
			</div>
		</div>
	);
}
