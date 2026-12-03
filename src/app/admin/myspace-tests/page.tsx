import Link from 'next/link';

import { AdminEmptyState, AdminPageHeader } from '@/components/admin/AdminPageHeader';
import {
	AdminBadge,
	AdminCard,
	AdminKpiStrip,
	AdminLink,
	AdminStat,
} from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { AdminTabs } from '@/components/admin/AdminTabs';
import { routes } from '@/config/routes';
import { myspaceTestsService } from '@/features/myspace-tests';

export const dynamic = 'force-dynamic';

export const metadata = {
	title: 'My Space Tests | Admin',
};

const STATUS_BADGE: Record<string, { label: string; tone: 'neutral' | 'success' | 'warning' }> = {
	DRAFT: { label: 'Nháp', tone: 'warning' },
	PUBLISHED: { label: 'Đã xuất bản', tone: 'success' },
	ARCHIVED: { label: 'Lưu trữ', tone: 'neutral' },
};

export default async function AdminMyspaceTestsPage() {
	const [tests, questions, stats] = await Promise.all([
		myspaceTestsService.listAdminTestsWithCounts(),
		myspaceTestsService.listQuestions({ take: 1 }),
		myspaceTestsService.getAttemptStatsByTest(),
	]);

	const statsById = new Map(stats.map((s) => [s.spaceTestId, s]));
	const totals = stats.reduce(
		(acc, s) => ({
			engaged: acc.engaged + s.engaged,
			completed: acc.completed + s.completed,
		}),
		{ engaged: 0, completed: 0 },
	);

	return (
		<div className={`${styles.page} ${styles.wide}`}>
			<AdminPageHeader
				title="Bài kiểm tra My Space"
				badge={<AdminBadge>{tests.length} bài test</AdminBadge>}
				description="Quản lý đề kiểm tra, ngân hàng câu hỏi và thống kê làm bài trong My Space."
				actions={
					<>
						<AdminLink href={routes.admin.myspaceTestNew} icon="plus" tone="secondary" size="sm">
							Tạo thủ công
						</AdminLink>
						<AdminLink href={routes.admin.myspaceQuestionsImport} tone="primary" size="sm">
							Import thông minh
						</AdminLink>
					</>
				}
			/>

			<div className={styles.stack}>
				<AdminTabs
					ariaLabel="Mục Bài kiểm tra My Space"
					activeId="tests"
					tabs={[
						{
							id: 'tests',
							label: 'Bài test',
							count: tests.length,
							href: routes.admin.myspaceTests,
						},
						{
							id: 'questions',
							label: 'Ngân hàng câu hỏi',
							count: questions.total,
							href: routes.admin.myspaceQuestions,
						},
						{ id: 'subjects', label: 'Môn học', href: routes.admin.myspaceSubjects },
						{
							id: 'analytics',
							label: 'Thống kê làm bài',
							count: totals.completed,
							href: routes.admin.myspaceTestAnalytics,
						},
					]}
				/>

				{tests.length > 0 ? (
					<AdminKpiStrip columns={3} ariaLabel="Tổng quan bài test">
						<AdminStat
							label="Lượt đã làm"
							value={totals.engaged.toLocaleString('vi-VN')}
							note="Trả lời ít nhất 1 câu"
						/>
						<AdminStat
							label="Hoàn thành nộp bài"
							value={totals.completed.toLocaleString('vi-VN')}
							note="Phiên đã nộp hợp lệ"
							href={routes.admin.myspaceTestAnalytics}
						/>
						<AdminStat
							label="Ngân hàng câu hỏi"
							value={questions.total.toLocaleString('vi-VN')}
							note="Câu hỏi khả dụng"
							href={routes.admin.myspaceQuestions}
						/>
					</AdminKpiStrip>
				) : null}

				{tests.length === 0 ? (
					<AdminEmptyState
						icon="analytics"
						title="Chưa có bài test"
						description="Bắt đầu bằng import thông minh để tạo bài kèm câu hỏi."
						action={{ href: routes.admin.myspaceQuestionsImport, label: 'Import thông minh' }}
					/>
				) : (
					<AdminCard title="Danh sách bài test" count={tests.length}>
						<div className="overflow-x-auto">
							<table className={styles.table}>
								<thead>
									<tr>
										<th>Bài test</th>
										<th>Môn học</th>
										<th className={styles.numeric}>Câu hỏi</th>
										<th className={styles.numeric}>Hoạt động</th>
										<th>Trạng thái</th>
									</tr>
								</thead>
								<tbody>
									{tests.map((test) => {
										const s = statsById.get(test.id);
										const badge = STATUS_BADGE[test.status] ?? {
											label: test.status,
											tone: 'neutral' as const,
										};
										return (
											<tr key={test.id}>
												<td>
													<Link
														href={routes.admin.myspaceTestEdit(test.id)}
														className={styles.sender}
													>
														{test.title}
													</Link>
													<p className={styles.meta}>/{test.slug}</p>
												</td>
												<td className="text-foreground-secondary">{test.subjectName}</td>
												<td className={styles.numeric}>
													{test.questionCount} câu/lần
													{test.attachedQuestionCount > 0 ? (
														<span className="block text-xs text-muted">
															{test.attachedQuestionCount} câu gắn
														</span>
													) : null}
												</td>
												<td className={styles.numeric}>
													{s ? (
														<span>
															<strong>{s.completed}</strong> nộp · {s.engaged} làm
															{s.avgScorePercent != null ? (
																<span className="block text-xs text-muted">
																	TB {s.avgScorePercent}%
																</span>
															) : null}
														</span>
													) : (
														<span className="text-muted">—</span>
													)}
												</td>
												<td>
													<AdminBadge tone={badge.tone} dot>
														{badge.label}
													</AdminBadge>
												</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					</AdminCard>
				)}
			</div>
		</div>
	);
}
