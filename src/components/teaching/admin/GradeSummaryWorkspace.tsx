import Link from 'next/link';

import { routes } from '@/config/routes';
import { getGradeSummary } from '@/features/teaching/domain/gradeSummary';
import type { TeachingGradebook } from '@/features/teaching/types';

import { GradeSummaryInteractive } from './GradeSummaryInteractive';

export function GradeSummaryWorkspace({ gradebook }: { gradebook: TeachingGradebook }) {
	const summary = getGradeSummary(gradebook);
	const classId = gradebook.class.id;

	if (!summary.ready) {
		const nonCancelledExpected = Math.max(
			summary.unfinished.length,
			gradebook.tutorials.length * gradebook.class.totalWeeks -
				gradebook.sessions.filter((session) => session.isCancelled).length,
		);
		const completedCount = Math.max(0, nonCancelledExpected - summary.unfinished.length);
		const progressPercent = nonCancelledExpected
			? Math.min(100, Math.round((completedCount / nonCancelledExpected) * 100))
			: 0;

		return (
			<section className="mc-surface space-y-5 p-5" aria-labelledby="grade-summary-heading">
				<div className="flex flex-wrap items-start justify-between gap-4">
					<div className="space-y-1">
						<h2 id="grade-summary-heading" className="text-lg font-semibold text-ink">
							Chưa thể xuất bảng tổng kết
						</h2>
						<p className="text-sm text-ink-secondary">
							Bảng tổng kết mở khi điểm danh và CP của tất cả các buổi trong kỳ đã được chốt.
						</p>
					</div>
					{nonCancelledExpected > 0 ? (
						<div className="min-w-44 space-y-1.5 text-right">
							<p className="text-xs font-semibold text-ink tabular-nums">
								{completedCount}/{nonCancelledExpected} buổi đã hoàn tất ({progressPercent}%)
							</p>
							<div className="teaching-progress-track" aria-hidden="true">
								<div className="teaching-progress-fill" style={{ width: `${progressPercent}%` }} />
							</div>
						</div>
					) : null}
				</div>

				{summary.studentCount === 0 ? (
					<p className="rounded-lg border border-mc-rule bg-surface-sunken px-3.5 py-2.5 text-sm text-ink-secondary">
						Lớp chưa có sinh viên đang học.
					</p>
				) : null}

				{summary.unassignedCount > 0 ? (
					<p className="rounded-lg border border-warning/30 bg-warning-subtle px-3.5 py-2.5 text-sm text-ink">
						<Link
							href={routes.mySpaceTeachingClassTab(classId, 'students')}
							className="font-semibold text-accent underline underline-offset-2"
						>
							{summary.unassignedCount} sinh viên chưa được phân tutorial
						</Link>
					</p>
				) : null}

				{summary.unfinished.length > 0 ? (
					<details className="border-t border-mc-rule pt-3" open>
						<summary className="min-h-10 cursor-pointer content-center text-sm font-semibold text-ink">
							{summary.unfinished.length} buổi cần hoàn tất
						</summary>
						<ul className="mt-2 max-h-96 divide-y divide-mc-rule overflow-y-auto rounded-lg border border-mc-rule bg-paper text-sm">
							{summary.unfinished.map((session) => (
								<li
									key={`${session.tutorialId}:${session.week}`}
									className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 hover:bg-surface-hover/60"
								>
									<span className="font-medium text-ink">
										{session.tutorial} · Tuần {session.week}
									</span>
									<div className="flex flex-wrap items-center gap-2">
										{session.missingSession ? (
											<span className="teaching-status text-xs" data-tone="muted">
												Chưa có buổi học
											</span>
										) : null}
										{!session.missingSession && session.attendance ? (
											<Link
												href={routes.mySpaceTeachingClassTab(
													classId,
													'attendance',
													session.week,
													session.tutorialId,
												)}
												className="teaching-icon-button min-h-8 px-2.5 text-xs font-semibold text-accent"
											>
												Chốt điểm danh
											</Link>
										) : null}
										{!session.missingSession && session.contribution ? (
											<Link
												href={routes.mySpaceTeachingClassTab(
													classId,
													'cp',
													session.week,
													session.tutorialId,
												)}
												className="teaching-icon-button min-h-8 px-2.5 text-xs font-semibold text-accent"
											>
												Chốt CP
											</Link>
										) : null}
									</div>
								</li>
							))}
						</ul>
					</details>
				) : null}
			</section>
		);
	}

	return (
		<GradeSummaryInteractive
			classId={classId}
			headers={summary.headers}
			rows={summary.rows as Parameters<typeof GradeSummaryInteractive>[0]['rows']}
		/>
	);
}
