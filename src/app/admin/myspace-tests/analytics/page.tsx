import { AdminEmptyState, AdminPageHeader } from '@/components/admin/AdminPageHeader';
import { AdminCard, AdminKpiStrip, AdminStat } from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { AdminTabs } from '@/components/admin/AdminTabs';
import { routes } from '@/config/routes';
import { myspaceTestsService } from '@/features/myspace-tests';

export const dynamic = 'force-dynamic';

export const metadata = {
	title: 'Thống kê Tests | Admin',
};

function formatWhen(iso: string) {
	return new Date(iso).toLocaleString('vi-VN', {
		timeZone: 'Asia/Ho_Chi_Minh',
		dateStyle: 'short',
		timeStyle: 'short',
	});
}

export default async function AdminMyspaceTestAnalyticsPage() {
	const overview = await myspaceTestsService.getAnalyticsOverview(30);
	const { totals, byTest, daily, recentCompletions } = overview;
	const completionRate =
		totals.engaged > 0 ? Math.round((totals.completed / totals.engaged) * 1000) / 10 : null;

	const maxDaily = Math.max(1, ...daily.map((d) => Math.max(d.opened, d.engaged, d.completed)));

	return (
		<div className={`${styles.page} ${styles.wide}`}>
			<AdminPageHeader
				breadcrumbs={[{ label: 'Bài kiểm tra My Space', href: routes.admin.myspaceTests }]}
				title="Thống kê làm bài"
				description="Đã làm = trả lời ≥ 1 câu. Hoàn thành / điểm TB / thời gian TB chỉ tính phiên ≥ 5 phút."
			/>

			<div className={styles.stack}>
				<AdminTabs
					ariaLabel="Mục Bài kiểm tra My Space"
					activeId="analytics"
					tabs={[
						{ id: 'tests', label: 'Bài test', href: routes.admin.myspaceTests },
						{ id: 'questions', label: 'Ngân hàng câu hỏi', href: routes.admin.myspaceQuestions },
						{ id: 'subjects', label: 'Môn học', href: routes.admin.myspaceSubjects },
						{ id: 'analytics', label: 'Thống kê làm bài', href: routes.admin.myspaceTestAnalytics },
					]}
				/>

				<AdminKpiStrip columns={4} ariaLabel="Tổng quan thống kê làm bài">
					<AdminStat
						label="Đã làm"
						value={totals.engaged.toLocaleString('vi-VN')}
						note={`Lượt mở thô: ${totals.opened.toLocaleString('vi-VN')}`}
					/>
					<AdminStat
						label="Hoàn thành"
						value={totals.completed.toLocaleString('vi-VN')}
						note="Đã nộp bài"
					/>
					<AdminStat
						label="Tỷ lệ nộp"
						value={completionRate != null ? `${completionRate}%` : '—'}
						note="Hoàn thành / đã làm"
					/>
					<AdminStat
						label="Điểm trung bình"
						value={totals.avgScorePercent != null ? `${totals.avgScorePercent}%` : '—'}
						note="Trên các bài đã nộp"
					/>
				</AdminKpiStrip>

				<AdminCard title="Theo bài test" count={byTest.length}>
					{byTest.length === 0 ? (
						<div className="p-6">
							<AdminEmptyState
								icon="analytics"
								title="Chưa có dữ liệu"
								description="Chưa có lượt làm bài để thống kê."
							/>
						</div>
					) : (
						<div className="overflow-x-auto">
							<table className={styles.table}>
								<thead>
									<tr>
										<th>Bài test</th>
										<th className={styles.numeric}>Đã làm</th>
										<th className={styles.numeric}>Hoàn thành</th>
										<th className={styles.numeric}>Tỷ lệ nộp</th>
										<th className={styles.numeric}>Điểm TB</th>
									</tr>
								</thead>
								<tbody>
									{byTest.map((t) => {
										const rate =
											t.engaged > 0 ? Math.round((t.completed / t.engaged) * 1000) / 10 : null;
										return (
											<tr key={t.spaceTestId}>
												<td>
													<p className="font-semibold text-foreground">{t.title}</p>
													<p className={styles.meta}>/{t.slug}</p>
												</td>
												<td className={styles.numeric}>{t.engaged}</td>
												<td className={styles.numeric}>{t.completed}</td>
												<td className={styles.numeric}>{rate != null ? `${rate}%` : '—'}</td>
												<td className={`${styles.numeric} font-semibold`}>
													{t.avgScorePercent != null ? `${t.avgScorePercent}%` : '—'}
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					)}
				</AdminCard>

				<AdminCard
					title="Xu hướng 30 ngày gần đây (UTC)"
					footer="Cột: mở (nhạt) · đã làm (vừa) · hoàn thành (đậm). Di chuột vào cột để xem chi tiết."
				>
					<div className="overflow-x-auto p-4">
						<div className="flex h-32 items-end gap-1" style={{ minWidth: daily.length * 18 }}>
							{daily.map((d) => (
								<div
									key={d.date}
									className="group relative flex flex-1 flex-col items-center justify-end gap-0.5"
									title={`${d.date}: mở ${d.opened}, làm ${d.engaged}, nộp ${d.completed}`}
								>
									<div
										className="w-full rounded-t-xs bg-accent/20"
										style={{
											height: `${(d.opened / maxDaily) * 100}%`,
											minHeight: d.opened ? 2 : 0,
										}}
									/>
									<div
										className="w-full rounded-t-xs bg-accent/55"
										style={{
											height: `${(d.engaged / maxDaily) * 100}%`,
											minHeight: d.engaged ? 2 : 0,
										}}
									/>
									<div
										className="w-full rounded-t-xs bg-accent"
										style={{
											height: `${(d.completed / maxDaily) * 100}%`,
											minHeight: d.completed ? 2 : 0,
										}}
									/>
								</div>
							))}
						</div>
					</div>
				</AdminCard>

				<AdminCard title="Nộp bài gần đây" count={recentCompletions.length}>
					{recentCompletions.length === 0 ? (
						<p className={styles.cardEmpty}>Chưa có ai nộp bài.</p>
					) : (
						<div className="overflow-x-auto">
							<table className={styles.table}>
								<thead>
									<tr>
										<th>Bài test</th>
										<th>Thời điểm nộp</th>
										<th className={styles.numeric}>Điểm số</th>
									</tr>
								</thead>
								<tbody>
									{recentCompletions.map((r) => (
										<tr key={r.id}>
											<td className="font-medium text-foreground">{r.title}</td>
											<td className="text-muted tabular-nums">{formatWhen(r.submittedAt)}</td>
											<td className={styles.numeric}>
												<strong className="font-semibold text-foreground">
													{r.score}/{r.total}
												</strong>{' '}
												<span className="text-muted">
													({Math.round((r.score / r.total) * 100)}%)
												</span>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
				</AdminCard>
			</div>
		</div>
	);
}
