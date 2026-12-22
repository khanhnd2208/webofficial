import { aboutCollaboration } from '@/content/about';
import { contactPage, introPage } from '@/content/publicMarketing';
import type { PrimaryNavItem } from '@/config/navigation';

interface CoverChapterProps {
	id: PrimaryNavItem['id'];
	label: string;
	number: number;
}

/**
 * The spread that shows while the page turns, just before the real page takes over. It is a
 * picture of what comes next, so it stays out of the accessibility tree and the tab order.
 */
export default function CoverChapter({ id, label, number }: CoverChapterProps) {
	const about = id === 'about';
	return (
		<div className="notebook-chapter" data-chapter={id} aria-hidden="true" inert>
			<div className="notebook-page notebook-page-left notebook-chapter-left">
				<p className="notebook-byline">Chương {number}</p>
				<p className="notebook-chapter-title">{label}</p>
				{about ? (
					contactPage.intro.map((paragraph) => (
						<p key={paragraph} className="notebook-body">
							{paragraph}
						</p>
					))
				) : (
					<p className="notebook-body">{introPage.doorHints.learning}</p>
				)}
			</div>
			<div className="notebook-page notebook-page-right notebook-chapter-right">
				{about ? (
					<>
						<p className="notebook-byline">{contactPage.collaborationTitle}</p>
						{aboutCollaboration.items.map((item) => (
							<div key={item.id} className="notebook-entry">
								<p className="notebook-entry-title">{item.title}</p>
								<p className="notebook-body">{item.description}</p>
							</div>
						))}
					</>
				) : null}
			</div>
		</div>
	);
}
