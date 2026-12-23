import type { ReactNode } from 'react';

import './notebook.css';

/**
 * A spread of the notebook that stands on its own: the same desk, paper and light, with no pages to
 * turn. For a page that belongs to the book but is not one of its chapters, such as the login page.
 */
export default function NotebookStill({
	spread,
	left,
	right,
}: {
	spread: string;
	left: ReactNode;
	right: ReactNode;
}) {
	return (
		<div className={`notebook notebook-${spread}`} data-chapter={spread}>
			<main className="notebook-scene">
				<div className="notebook-desk" aria-hidden="true" />
				<div
					className="notebook-spread"
					data-spread={spread}
					data-open=""
					data-leaf="0"
					data-ink="dry"
				>
					<div className="notebook-page notebook-page-left">{left}</div>
					<div className="notebook-page notebook-page-right">{right}</div>
				</div>
				<div className="notebook-light" aria-hidden="true">
					<div className="notebook-beam">
						<div className="notebook-bars" />
					</div>
				</div>
			</main>
		</div>
	);
}
