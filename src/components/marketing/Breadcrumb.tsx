import Link from 'next/link';

import { Icon } from '@/components/ui/Icon';

export type BreadcrumbItem = {
	label: string;
	href?: string;
};

type BreadcrumbProps = {
	items: BreadcrumbItem[];
};

/**
 * Simple breadcrumb for marketing/service pages.
 */
export function Breadcrumb({ items }: BreadcrumbProps) {
	if (items.length === 0) return null;

	return (
		<nav aria-label="Đường dẫn" className="text-xs text-ink-secondary">
			<ol className="flex flex-wrap items-center gap-1.5">
				{items.map((item, index) => {
					const isLast = index === items.length - 1;
					return (
						<li key={`${item.label}-${index}`} className="flex min-w-0 items-center gap-1.5">
							{index > 0 ? (
								<Icon name="chevron_right" size={14} className="shrink-0 text-ink-secondary/45" />
							) : null}
							{item.href && !isLast ? (
								<Link
									href={item.href}
									className="inline-flex min-h-8 items-center tracking-[0.04em] uppercase transition-colors hover:text-ink"
								>
									{item.label}
								</Link>
							) : (
								<span
									className={
										isLast
											? 'inline-flex min-h-8 items-center truncate font-semibold tracking-[0.04em] text-ink uppercase'
											: 'inline-flex min-h-8 items-center tracking-[0.04em] uppercase'
									}
									aria-current={isLast ? 'page' : undefined}
								>
									{item.label}
								</span>
							)}
						</li>
					);
				})}
			</ol>
		</nav>
	);
}
