'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';

import { Icon } from '@/components/ui/Icon';
import type { PublicCaseStudyListItem } from '@/features/active-recall/caseStudy/types';

import { isCaseDone, lastCaseId, pickRandomCase, subscribeCaseProgress } from './caseProgress';
import styles from './caseStudy.module.css';

const ROLL_MS = 900;
const ROLL_STEP_MS = 80;

function prefersReducedMotion() {
	return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * The Case Study start screen: one button draws a random case (unsolved
 * first, never revealing how many exist). Finished cases collect as small
 * numbered badges in the corner so students can reopen them.
 */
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
	const router = useRouter();
	const doneSnapshot = useSyncExternalStore(
		subscribeCaseProgress,
		() =>
			cases
				.filter((item) => isCaseDone(item.id))
				.map((item) => item.id)
				.join(' '),
		() => '',
	);
	const doneIds = useMemo(() => new Set(doneSnapshot.split(' ').filter(Boolean)), [doneSnapshot]);
	const [rolling, setRolling] = useState<PublicCaseStudyListItem | null>(null);
	const timers = useRef<number[]>([]);
	const hrefOf = (id: string) => `${basePath}/${encodeURIComponent(id)}`;
	const manyLessons = new Set(cases.map((item) => item.lessonNumber)).size > 1;
	const done = cases.filter((item) => doneIds.has(item.id));

	useEffect(() => {
		const pending = timers.current;
		return () => pending.forEach((id) => window.clearTimeout(id));
	}, []);

	function draw() {
		const id = pickRandomCase(
			cases.map((item) => item.id),
			doneIds,
			lastCaseId(),
		);
		const chosen = cases.find((item) => item.id === id);
		if (!chosen) return;
		router.prefetch(hrefOf(chosen.id));
		if (prefersReducedMotion() || cases.length < 2) {
			setRolling(chosen);
			router.push(hrefOf(chosen.id));
			return;
		}
		const steps = Math.floor(ROLL_MS / ROLL_STEP_MS);
		for (let step = 0; step < steps; step += 1) {
			timers.current.push(
				window.setTimeout(() => {
					setRolling(cases[Math.floor(Math.random() * cases.length)]);
				}, step * ROLL_STEP_MS),
			);
		}
		timers.current.push(
			window.setTimeout(() => {
				setRolling(chosen);
				router.push(hrefOf(chosen.id));
			}, ROLL_MS),
		);
	}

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
						Hệ thống chọn ngẫu nhiên một case cho bạn. Đọc phần giới thiệu, lật thẻ để xem toàn bộ
						case và câu hỏi, tự trả lời rồi kiểm tra bằng gợi ý hoặc đáp án mẫu.
					</p>
				</header>

				<section className={styles.stage} aria-label="Chọn case ngẫu nhiên">
					{done.length ? (
						<nav className={styles.doneTray} aria-label="Case bạn đã làm, mở lại để đọc">
							<span className={styles.doneLabel}>Đã làm</span>
							<ol className={styles.doneList}>
								{done.map((item) => {
									const label = manyLessons
										? `${item.lessonNumber}.${item.number}`
										: `${item.number}`;
									return (
										<li key={item.id}>
											<Link
												href={hrefOf(item.id)}
												className={styles.doneBadge}
												title={item.title}
												aria-label={`Đọc lại case ${label}: ${item.title}`}
											>
												<span className="tabular-nums">{label}</span>
											</Link>
										</li>
									);
								})}
							</ol>
						</nav>
					) : null}
					<div
						className={styles.stageDisplay}
						aria-live="polite"
						data-rolling={rolling ? 'true' : undefined}
						aria-busy={rolling ? true : undefined}
					>
						{rolling ? (
							<>
								<span className={styles.stageNum}>Case {rolling.number}</span>
								<span className={styles.stageTitle}>{rolling.title}</span>
							</>
						) : (
							<>
								<span className={styles.stageIcon} aria-hidden="true">
									<Icon name="shuffle" size={28} />
								</span>
								<span className={styles.stageTitle}>Case tiếp theo đang chờ bạn</span>
								<span className={styles.muted}>Mỗi lần bấm là một tình huống mới.</span>
							</>
						)}
					</div>
					<button
						type="button"
						className={styles.drawButton}
						onClick={draw}
						disabled={Boolean(rolling)}
					>
						<Icon name="shuffle" size={20} aria-hidden="true" />
						{rolling ? 'Đang chọn…' : 'Chọn ngẫu nhiên một case'}
					</button>
				</section>
				<p className={styles.note}>Tiến độ chỉ lưu trên trình duyệt này, không cần đăng nhập.</p>
			</div>
		</main>
	);
}
