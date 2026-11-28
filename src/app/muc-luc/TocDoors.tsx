import type { ReactNode } from 'react';
import Link from 'next/link';

import { routes } from '@/config/routes';
import styles from './toc.module.css';

export interface TocDoor {
	id: string;
	index: string;
	href: string;
	label: string;
	description: ReactNode;
}

/** The same two doors for every visitor; admin workspaces live in the account menu. */
export const TOC_DOORS: TocDoor[] = [
	{
		id: 'about',
		index: '01',
		href: routes.contact,
		label: 'Về tôi',
		description: 'Tôi là ai, tôi dạy gì, và cách liên hệ.',
	},
	{
		id: 'learning',
		index: '02',
		href: routes.learnCourses,
		label: 'Học tập',
		description: 'Khóa học tự học, trang lớp và ôn tập.',
	},
];

/** → stays on this site; ↗ leaves it. */
function Arrow({ external }: { external: boolean }) {
	return (
		<span className={styles.arrow} data-external={external ? '' : undefined} aria-hidden="true">
			{external ? '↗' : '→'}
		</span>
	);
}

/** Typography alone carries each door: index, title with its arrow, one line of description. */
function Door({ item, testId }: { item: TocDoor; testId: string }) {
	return (
		<Link href={item.href} className={styles.door} data-testid={testId}>
			<span className={styles.doorTop}>
				<span className={styles.doorIndex} aria-hidden="true">
					{item.index}
				</span>
				<span className={styles.doorRule} aria-hidden="true" />
			</span>
			<span className={styles.doorText}>
				<span className={styles.doorTitleRow}>
					<span className={styles.doorTitle}>{item.label}</span>
					<Arrow external={/^https?:/.test(item.href)} />
				</span>
				<span className={styles.doorDescription}>{item.description}</span>
			</span>
		</Link>
	);
}

/** Every Mục lục door at once: Về tôi (01), then Học tập (02). */
export default function TocDoors({ doors = TOC_DOORS }: { doors?: TocDoor[] }) {
	return (
		<nav aria-label="Mục lục" className={styles.navigation}>
			{doors.map((door) => (
				<Door key={door.id} item={door} testId={`gate-item-${door.id}`} />
			))}
		</nav>
	);
}
