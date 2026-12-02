'use client';

import Link from 'next/link';
import { useMemo, useSyncExternalStore } from 'react';

import { Icon } from '@/components/ui/Icon';
import type { PublicCaseStudyListItem } from '@/features/active-recall/caseStudy/types';

import {
	caseStatus,
	parseCaseProgress,
	readCaseProgressRaw,
	subscribeCaseProgress,
	type CaseStatus,
} from './caseProgress';
import styles from './caseStudy.module.css';

function statusSnapshot(cases: PublicCaseStudyListItem[]) {
	return cases
		.map((item) => caseStatus(parseCaseProgress(readCaseProgressRaw(item.id)), item.questionCount))
		.join(',');
}

const STATUS_LABEL: Record<CaseStatus, string | null> = {
	new: null,
	started: 'Đang làm',
	done: 'Đã xong',
};

export function CaseStudyIndex({
	title,
	cases,
	basePath,
	backHref,
	backLabel,
}: {
	title: string;
	cases: PublicCaseStudyListItem[];
	/** Each case opens at `${basePath}/${id}`. */
	basePath: string;
	backHref: string;
	backLabel: string;
}) {
	const snapshot = useSyncExternalStore(
		subscribeCaseProgress,
		() => statusSnapshot(cases),
		() => '',
	);
	const statuses = useMemo(() => snapshot.split(',') as CaseStatus[], [snapshot]);
	const doneCount = statuses.filter((status) => status === 'done').length;
	const lessons = useMemo(() => {
		const groups: {
			key: string;
			label: string;
			items: { item: PublicCaseStudyListItem; index: number }[];
		}[] = [];
		cases.forEach((item, index) => {
			const key = `${item.lessonNumber}|${item.lessonTitle}`;
			let group = groups.find((entry) => entry.key === key);
			if (!group) {
				const label = item.lessonNumber
					? `Bài ${item.lessonNumber}${item.lessonTitle ? ` · ${item.lessonTitle}` : ''}`
					: item.lessonTitle || 'Case';
				group = { key, label, items: [] };
				groups.push(group);
			}
			group.items.push({ item, index });
		});
		return groups;
	}, [cases]);

	return (
		<main className={styles.page}>
			<div className={styles.inner}>
				<nav className={styles.crumbs} aria-label="Điều hướng">
					<Link href={backHref} className={styles.back}>
						<Icon name="arrow_back" size={16} aria-hidden="true" />
						{backLabel}
					</Link>
				</nav>
				<header className={styles.head}>
					<p className={styles.kicker}>Case Study · {title}</p>
					<h1 className={styles.title}>Giải case</h1>
					<p className={styles.lead}>
						Chọn một case, đọc bối cảnh và tự viết câu trả lời. Sau đó mở đáp án mẫu để so sánh và
						xem lỗi thường gặp.
					</p>
					<p className={styles.muted}>
						<span className="tabular-nums">{cases.length}</span> case
						{doneCount ? (
							<>
								{' '}
								· <strong className="tabular-nums">Đã xong {doneCount}</strong>
							</>
						) : null}
					</p>
				</header>

				{lessons.map((group) => (
					<section key={group.key} className={styles.group} aria-label={group.label}>
						<h2 className={styles.groupTitle}>{group.label}</h2>
						<ol className={styles.caseList}>
							{group.items.map(({ item, index }) => {
								const status = statuses[index] ?? 'new';
								return (
									<li key={item.id}>
										<Link
											href={`${basePath}/${encodeURIComponent(item.id)}`}
											className={styles.caseRow}
											data-status={status}
										>
											<span className={styles.caseNum} aria-hidden="true">
												{status === 'done' ? <Icon name="check" size={16} /> : item.number}
											</span>
											<span className={styles.caseBody}>
												<span className={styles.caseTitle}>
													<span className="sr-only">Case {item.number}: </span>
													{item.title}
												</span>
												<span className={styles.caseMeta}>
													<span className="tabular-nums">{item.questionCount} câu hỏi</span>
													{STATUS_LABEL[status] ? (
														<span className={styles.caseStatus}>{STATUS_LABEL[status]}</span>
													) : null}
												</span>
											</span>
											<Icon name="chevron_right" size={18} aria-hidden="true" />
										</Link>
									</li>
								);
							})}
						</ol>
					</section>
				))}
				<p className={styles.note}>Bài làm chỉ lưu trên trình duyệt này, không cần đăng nhập.</p>
			</div>
		</main>
	);
}
