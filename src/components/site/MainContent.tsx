'use client';

import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

import RouteEntrance from '@/components/motion/RouteEntrance';
import { isInternalChromePath } from '@/config/navigation';

import { chapterAt } from './cover/notebookAddress';
import JourneyTransition from './JourneyTransition';

/**
 * Light entrance on public routes. The notebook plays the journey transition, and keeps one key
 * for all its addresses: turning a page changes the address and must not mount a new notebook.
 * Workspaces with their own chrome get no entrance.
 */
export default function MainContent({ children }: { children: ReactNode }) {
	const pathname = usePathname();

	if (isInternalChromePath(pathname)) {
		return <div id="main-content">{children}</div>;
	}

	return (
		<div id="main-content">
			{chapterAt(pathname) ? (
				<JourneyTransition page="notebook">{children}</JourneyTransition>
			) : (
				<RouteEntrance key={pathname}>{children}</RouteEntrance>
			)}
		</div>
	);
}
