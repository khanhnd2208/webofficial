import { aboutCollaboration, aboutHero } from '@/content/about';
import { contactChannels, contactPage } from '@/content/publicMarketing';
import type { InquiryType } from '@/features/inquiries/constants';

import { CHAPTER_HREF } from './notebookAddress';
import type { Place } from './pageTurn';
import {
	ChapterHeading,
	Handwriting,
	LeaderRow,
	PageFoot,
	Spread,
	type SpreadState,
} from './Spread';

/** Chapter 1, Về tôi: who Khánh is, what to do together, and how to reach him. */
export default function AboutSpread({
	state,
	turnLeaf,
	onMessage,
}: {
	state: SpreadState;
	turnLeaf: (leaf: Place['leaf']) => void;
	onMessage: (topic?: InquiryType) => void;
}) {
	return (
		<Spread
			chapter="about"
			state={state}
			left={
				<>
					<ChapterHeading number={1} title="Về tôi" />
					<p className="notebook-lead">
						{aboutHero.fullName}, {aboutHero.role} tại {aboutHero.organisation}.
					</p>
					{contactPage.intro.map((paragraph) => (
						<p key={paragraph} className="notebook-body">
							{paragraph}
						</p>
					))}
					<div className="notebook-message">
						<button
							type="button"
							className="notebook-link notebook-message-link"
							onClick={() => onMessage()}
							data-testid="about-message"
						>
							<span className="notebook-marked">{contactPage.messageLabel}</span>
						</button>
						<span className="notebook-ink notebook-ink-arrow" aria-hidden="true" />
						<Handwriting text={contactPage.messageNote} ink="few-lines" />
					</div>
					<PageFoot chapter="about" leaf={0} turnLeaf={turnLeaf} />
				</>
			}
			right={
				<>
					<h2 className="notebook-heading" data-title="1" tabIndex={-1}>
						{contactPage.collaborationTitle}
					</h2>
					{aboutCollaboration.items.map((item) => (
						<div key={item.id} className="notebook-topic">
							<h3>
								<button
									type="button"
									className="notebook-link"
									title="Trao đổi chủ đề này"
									onClick={() => onMessage(item.inquiryType)}
									data-testid={`about-topic-${item.id}`}
								>
									{item.title}
								</button>
							</h3>
							<p className="notebook-body">{item.description}</p>
						</div>
					))}
					<h2 className="notebook-heading">{contactPage.channelsTitle}</h2>
					<ul className="notebook-rows">
						{contactChannels.map((channel) => (
							<li key={channel.id}>
								<a
									className="notebook-row"
									href={channel.href}
									data-testid={`contact-${channel.id}`}
									{...(channel.href.startsWith('http')
										? { target: '_blank', rel: 'noopener noreferrer' }
										: {})}
								>
									<LeaderRow label={channel.label} end={channel.value} />
								</a>
								{'note' in channel ? <p className="notebook-aside">{channel.note}</p> : null}
							</li>
						))}
					</ul>
					<PageFoot
						chapter="about"
						leaf={1}
						turnLeaf={turnLeaf}
						next={{ href: CHAPTER_HREF.learning, label: 'Học tập' }}
					/>
				</>
			}
		/>
	);
}
