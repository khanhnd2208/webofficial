import { AdminEmptyState, AdminPageHeader } from '@/components/admin/AdminPageHeader';
import pageStyles from '@/components/admin/AdminPages.module.css';
import {
	AdminBadge,
	AdminCard,
	AdminKpiStrip,
	AdminLink,
	AdminStat,
} from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { routes } from '@/config/routes';
import { UNRELEASED_IS_CLOSED } from '@/features/unreleased-quiz/availability';
import { QUESTIONS } from '@/features/unreleased-quiz/content/questions';
import { MISMATCH_NOTES, resultCopy } from '@/features/unreleased-quiz/content/results';
import type { GroupId, QuestionId } from '@/features/unreleased-quiz/domain/quiz';
import { getQuizReport } from '@/features/unreleased-quiz/services/responseService';

import { requireAdmin } from '../requireAdmin';

export const dynamic = 'force-dynamic';

const GROUPS: GroupId[] = ['chua-chon-bai', 'ban-nhap', 'doi-giong', 'dung-bai'];
const QUESTION_IDS: QuestionId[] = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6', 'q7'];

const VARIANT_LABELS: Record<string, string> = {
	'no-direction': 'Chưa có hướng ứng tuyển',
	'no-jd': 'Có hướng, chưa đọc kỹ JD',
	'unclear-job': 'Đã đọc JD, chưa rõ công việc',
	'unclear-requirements': 'Đã đọc JD, chưa rõ yêu cầu',
};

const number = (value: number) => value.toLocaleString('vi-VN');
const percent = (part: number, whole: number) =>
	whole ? `${Math.round((part / whole) * 100)}%` : '—';

const timeFormatter = new Intl.DateTimeFormat('vi-VN', {
	timeZone: 'Asia/Ho_Chi_Minh',
	day: '2-digit',
	month: '2-digit',
	hour: '2-digit',
	minute: '2-digit',
});

function Bar({ share }: { share: number }) {
	return (
		<span className={pageStyles.progressTrack}>
			<span className={pageStyles.progressFill} style={{ width: `${Math.round(share * 100)}%` }} />
		</span>
	);
}

export default async function UnreleasedQuizAdminPage() {
	const denied = await requireAdmin();
	if (denied) return denied;

	const { report, recent } = await getQuizReport();
	const people = report.people;

	return (
		<div className={`${styles.page} ${styles.wide}`}>
			<AdminPageHeader
				title="Quiz UNRELEASED"
				badge={
					<AdminBadge tone="neutral" dot>
						{UNRELEASED_IS_CLOSED ? 'Đã đóng sự kiện' : 'Đang mở'}
					</AdminBadge>
				}
				description="Kết quả ẩn danh từ /unreleased. Nhóm và phân bố đáp án tính theo lần làm gần nhất của mỗi người; không lưu tên, email hay IP."
				actions={
					<>
						<a
							href={routes.admin.unreleasedQuizExport}
							className={`${styles.button} ${styles.secondary} ${styles.buttonSm}`}
						>
							Tải CSV
						</a>
						<AdminLink href={routes.unreleased} icon="external" tone="quiet" size="sm" external>
							{UNRELEASED_IS_CLOSED ? 'Xem trang thông báo' : 'Mở quiz'}
						</AdminLink>
					</>
				}
			/>

			{report.responses === 0 ? (
				<AdminEmptyState
					icon="analytics"
					title="Chưa có ai làm quiz"
					description="Kết quả sẽ hiện ở đây ngay khi người đầu tiên làm xong."
				/>
			) : (
				<div className={styles.stack}>
					<AdminKpiStrip columns={4} ariaLabel="Tổng quan quiz">
						<AdminStat
							label="Người làm quiz"
							value={number(people)}
							note="Mỗi trình duyệt tính là một người"
						/>
						<AdminStat
							label="Lượt hoàn thành"
							value={number(report.responses)}
							note={`${number(report.retakes)} lượt làm lại`}
						/>
						<AdminStat
							label="Bấm Đăng ký sau quiz"
							value={number(report.registerClickPeople)}
							note={`${percent(report.registerClickPeople, people)} số người làm quiz`}
						/>
						<AdminStat
							label="Nhóm đông nhất"
							value={
								resultCopy(
									GROUPS.reduce((top, id) => (report.groups[id] > report.groups[top] ? id : top)),
									null,
								).name
							}
							note="Theo lần làm gần nhất"
						/>
					</AdminKpiStrip>

					<div className="grid gap-4 lg:grid-cols-2">
						<div className={styles.stack}>
							<AdminCard title="Bốn điểm xuất phát" count={people}>
								<div className="overflow-x-auto">
									<table className={styles.table}>
										<thead>
											<tr>
												<th>Nhóm</th>
												<th className={styles.numeric}>Người</th>
												<th className={styles.numeric}>Tỷ lệ</th>
											</tr>
										</thead>
										<tbody>
											{GROUPS.map((id) => (
												<tr key={id}>
													<td>
														<strong className="font-semibold text-foreground">
															{resultCopy(id, null).name}
														</strong>
														{id === 'chua-chon-bai' ? (
															<ul className="mt-1 space-y-0.5 text-xs text-muted">
																{Object.entries(VARIANT_LABELS).map(([variant, label]) => (
																	<li key={variant}>
																		{label}: {number(report.variants[variant] ?? 0)}
																	</li>
																))}
															</ul>
														) : null}
													</td>
													<td className={styles.numeric}>{number(report.groups[id])}</td>
													<td className={styles.numeric}>{percent(report.groups[id], people)}</td>
												</tr>
											))}
										</tbody>
									</table>
								</div>
							</AdminCard>

							<AdminCard
								title="Câu trả lời lệch nhau"
								footer="Chỉ tính ở ba nhóm có chấm điểm (câu 5–7)."
							>
								<ul className={styles.cardRows}>
									{Object.entries(MISMATCH_NOTES).map(([key, note]) => (
										<li
											key={key}
											className="flex items-center justify-between gap-4 px-4 py-2.5 text-sm"
										>
											<span className="text-foreground">{note.title}</span>
											<span className="font-semibold tabular-nums text-foreground">
												{number(report.notes[key] ?? 0)}
											</span>
										</li>
									))}
								</ul>
							</AdminCard>
						</div>

						<AdminCard title="Lượt hoàn thành theo ngày" count={report.daily.length}>
							<div className="overflow-x-auto">
								<table className={styles.table}>
									<thead>
										<tr>
											<th>Ngày</th>
											<th className={styles.numeric}>Lượt</th>
										</tr>
									</thead>
									<tbody>
										{[...report.daily].reverse().map((row) => (
											<tr key={row.day}>
												<td className="tabular-nums">{row.day.split('-').reverse().join('/')}</td>
												<td className={`${styles.numeric} font-medium`}>{number(row.responses)}</td>
											</tr>
										))}
									</tbody>
								</table>
							</div>
						</AdminCard>
					</div>

					<section>
						<div className="mb-3">
							<h2 className="text-sm font-semibold text-foreground">Phân bố đáp án</h2>
							<p className={styles.meta}>
								Câu 2 và câu 5–7 chỉ hỏi người đi đúng nhánh, nên tổng số người mỗi câu khác nhau.
							</p>
						</div>
						<div className="grid gap-4 lg:grid-cols-2">
							{QUESTION_IDS.map((id, index) => {
								const counts = report.answers[id];
								const answered = Object.values(counts).reduce((sum, value) => sum + value, 0);
								return (
									<div key={id} className={styles.panel}>
										<p className={styles.meta}>
											Câu {index + 1} · {number(answered)} người trả lời
										</p>
										<p className="mt-1 text-sm font-semibold text-foreground">
											{QUESTIONS[id].prompt}
										</p>
										<ul className="mt-3 space-y-2.5 text-sm">
											{QUESTIONS[id].options.map((option) => {
												const count = counts[option.key] ?? 0;
												return (
													<li
														key={option.key}
														className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-x-2.5 gap-y-1"
													>
														<span className="text-xs font-semibold text-muted">{option.key}</span>
														<span className="text-foreground">{option.text}</span>
														<span className="text-xs font-medium tabular-nums text-muted">
															<strong className="text-foreground">{number(count)}</strong> ·{' '}
															{percent(count, answered)}
														</span>
														<span />
														<div className="col-span-2">
															<Bar share={answered ? count / answered : 0} />
														</div>
													</li>
												);
											})}
										</ul>
									</div>
								);
							})}
						</div>
					</section>

					<AdminCard title="50 lượt gần nhất" count={recent.length}>
						<div className="overflow-x-auto">
							<table className={`${styles.table} ${styles.tableMedium}`}>
								<thead>
									<tr>
										<th>Lúc</th>
										<th>Nhóm</th>
										<th>Đáp án (câu 1–7)</th>
										<th>Đăng ký</th>
										<th>Mã người</th>
									</tr>
								</thead>
								<tbody>
									{recent.map((row) => (
										<tr key={row.id}>
											<td className="whitespace-nowrap text-muted tabular-nums">
												{timeFormatter.format(row.createdAt)}
											</td>
											<td>
												<span className="font-medium text-foreground">
													{resultCopy(row.group as GroupId, null).name}
												</span>
												{row.variant ? (
													<span className="block text-xs text-muted">
														{VARIANT_LABELS[row.variant] ?? row.variant}
													</span>
												) : null}
											</td>
											<td className="font-mono text-xs">
												{QUESTION_IDS.map((id) => row[id] ?? '–').join(' ')}
											</td>
											<td>
												{row.registerClickedAt ? (
													<AdminBadge tone="success" dot>
														Đã bấm
													</AdminBadge>
												) : (
													<span className="text-muted">—</span>
												)}
											</td>
											<td className="font-mono text-xs text-muted">
												{row.respondentId.slice(0, 8)}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</AdminCard>
				</div>
			)}
		</div>
	);
}
