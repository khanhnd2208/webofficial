import type { ReactNode } from 'react';

import PageSiteHeader from './PageSiteHeader';

/**
 * A single sheet of the notebook on the oak desk, for public pages that do not follow Dawn/Night:
 * account, policies, errors, Active Recall. Styles: `src/app/book-sheet.css`.
 */
export default function BookSheet({
	children,
	as: Root = 'main',
	wide = false,
	withHeader = false,
	className = '',
	testId,
}: {
	children: ReactNode;
	/** <div> when a child owns <main>. */
	as?: 'main' | 'div';
	/** A wider sheet, for tables. */
	wide?: boolean;
	/** Lay the site header on the desk where the root layout leaves it out (404, error, goodbye). */
	withHeader?: boolean;
	className?: string;
	testId?: string;
}) {
	return (
		<div className={`book-desk ${className}`.trim()} data-testid={testId}>
			{withHeader ? <PageSiteHeader /> : null}
			<Root className={`book-sheet ${wide ? 'book-sheet--wide' : ''}`.trim()}>
				{children}
				<span className="book-ribbon" aria-hidden="true" />
			</Root>
			<div className="book-window" aria-hidden="true" />
		</div>
	);
}
