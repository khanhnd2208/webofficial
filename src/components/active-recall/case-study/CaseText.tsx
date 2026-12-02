import { Fragment, useMemo } from 'react';

import { parseCaseBlocks, type CaseInline } from '@/features/active-recall/caseStudy/caseText';

import styles from './caseStudy.module.css';

function Inline({ nodes }: { nodes: CaseInline[] }) {
	return nodes.map((node, index) => {
		if (node.type === 'text') return <Fragment key={index}>{node.text}</Fragment>;
		if (node.type === 'break') return <br key={index} />;
		if (node.type === 'strong') {
			return (
				<strong key={index}>
					<Inline nodes={node.children} />
				</strong>
			);
		}
		return (
			<mark key={index} className={styles.theory}>
				<Inline nodes={node.children} />
			</mark>
		);
	});
}

/** Case text with paragraphs, lists, bold, and highlighted theory spans. */
export function CaseText({ text, className }: { text: string; className?: string }) {
	const blocks = useMemo(() => parseCaseBlocks(text), [text]);
	return (
		<div className={`${styles.prose} ${className ?? ''}`}>
			{blocks.map((block, index) =>
				block.type === 'list' ? (
					<ul key={index}>
						{block.items.map((item, itemIndex) => (
							<li key={itemIndex}>
								<Inline nodes={item} />
							</li>
						))}
					</ul>
				) : (
					<p key={index}>
						<Inline nodes={block.children} />
					</p>
				),
			)}
		</div>
	);
}
