import Link from 'next/link';

import { analyticsStyles, computeDelta, formatDuration } from '@/components/admin/analytics';
import { AdminIcon } from '@/components/admin/AdminIcon';
import { AdminPageHeader } from '@/components/admin/AdminPageHeader';
import pageStyles from '@/components/admin/AdminPages.module.css';
import {
	AdminBadge,
	AdminCard,
	AdminKpiStrip,
	AdminLink,
	AdminStat,
} from '@/components/admin/AdminPrimitives';
import { adminDate, excerpt, relativeTime } from '@/components/admin/inquiryNavigation';
import styles from '@/components/admin/AdminStudio.module.css';
import { routes } from '@/config/routes';
import { countWaiting } from '@/features/booking/services/overviewService';
import { INQUIRY_TYPE_LABELS } from '@/features/inquiries/constants';
import {
	countFailedNotifications,
	getAdminLearningPulse,
	getAdminOverviewStats,
	listActiveClasses,
} from '@/services/adminDashboardService';
import { listInquiries } from '@/services/inquiryService';
import { auth } from '@/lib/auth';

import { requireAdmin } from './requireAdmin';

export const dynamic = 'force-dynamic';

const vi = (value: number) => value.toLocaleString('vi-VN');

function DeltaPill({ delta }: { delta: ReturnType<typeof computeDelta> }) {
	const arrow = delta.direction === 'up' ? '▲' : delta.direction === 'down' ? '▼' : '•';
	return (
		<span
			className={analyticsStyles.delta}
			data-direction={delta.direction}
			title={`So với 7 ngày trước: ${delta.label}`}
		>
			<span aria-hidden="true">{arrow}</span>
			{delta.label}
		</span>
	);
}

export default async function AdminHomePage() {
	const denied = await requireAdmin();
	if (denied) return denied;

	const session = await auth();
	const [stats, recent, failedNotifications, activeClasses, pulse, bookings] = await Promise.all([
		getAdminOverviewStats(),
		listInquiries({ status: 'NEW', page: 1, limit: 6 }),
		countFailedNotifications(),
		listActiveClasses(),
		getAdminLearningPulse(),
		countWaiting(session!.user.id),
	]);
	const waiting = stats.website.newInquiries;
	const classes = activeClasses.items;
	const learnDelta = computeDelta(pulse.learn.activeLearners, pulse.learn.previousActiveLearners);
	const recallDelta = computeDelta(pulse.recall.learners, pulse.recall.previousLearners);

	return (
		<div className={styles.page}>
			<AdminPageHeader
				title="Tổng quan"
				description="Hàng đợi liên hệ, lớp học đang vận hành và nhịp học tập trong 7 ngày gần nhất."
				actions={
					<>
						<AdminLink href={routes.mySpaceTeaching} icon="teaching" tone="secondary" size="sm">
							Lớp & môn học
						</AdminLink>
						<AdminLink
							href={waiting > 0 ? `${routes.admin.inquiries}?status=NEW` : routes.admin.inquiries}
							icon="inbox"
							tone="primary"
							size="sm"
						>
							{waiting > 0 ? `Xử lý ${vi(waiting)} liên hệ mới` : 'Mở hộp thư'}
						</AdminLink>
					</>
				}
			/>

			<div className={styles.stack}>
				{bookings > 0 ? (
					<section className={styles.callout}>
						<p className="inline-flex items-center gap-2 font-medium">
							{vi(bookings)} yêu cầu đặt lịch chờ duyệt
						</p>
						<AdminLink href={routes.admin.booking} tone="secondary" size="sm">
							Xem và duyệt
						</AdminLink>
					</section>
				) : null}
				{failedNotifications > 0 ? (
					<section className={styles.alert} role="alert">
						<p className="inline-flex items-center gap-2 font-medium">
							<AdminIcon name="warning" size={16} />
							{vi(failedNotifications)} thông báo liên hệ gửi thất bại
						</p>
						<AdminLink href={`${routes.admin.inquiries}?notice=failed`} tone="secondary" size="sm">
							Xem thông báo lỗi
						</AdminLink>
					</section>
				) : null}

				<AdminKpiStrip columns={4} ariaLabel="Chỉ số nhanh">
					<AdminStat
						label="Liên hệ chờ xử lý"
						value={vi(waiting)}
						note={waiting > 0 ? 'Cần phản hồi sớm' : 'Hộp thư đã gọn'}
						href={`${routes.admin.inquiries}?status=NEW`}
						badge={
							waiting > 0 ? (
								<AdminBadge tone="accent" dot>
									Mới
								</AdminBadge>
							) : (
								<AdminBadge tone="success" dot>
									Gọn
								</AdminBadge>
							)
						}
					/>
					<AdminStat
						label="Lớp đang dạy"
						value={vi(activeClasses.total)}
						note={`Active Recall: ${vi(stats.activeRecall.published)}/${vi(stats.activeRecall.decks)} bộ công khai`}
						href={routes.mySpaceTeaching}
					/>
					<AdminStat
						label={`Người học tự học (${pulse.days}N)`}
						value={vi(pulse.learn.activeLearners)}
						note={`${formatDuration(pulse.learn.totalSeconds)} học · ${vi(pulse.learn.completions)} hoàn thành`}
						href={routes.admin.learnAnalytics}
						badge={<DeltaPill delta={learnDelta} />}
					/>
					<AdminStat
						label={`Khách ôn Recall (${pulse.days}N)`}
						value={vi(pulse.recall.learners)}
						note={`${vi(pulse.recall.sessions)} phiên · ${vi(pulse.recall.reveals)} lượt mở đáp án`}
						href={routes.admin.recallAnalytics}
						badge={<DeltaPill delta={recallDelta} />}
					/>
				</AdminKpiStrip>

				<div className={styles.overview}>
					<AdminCard
						title="Liên hệ mới"
						count={waiting}
						action={{ href: `${routes.admin.inquiries}?status=NEW`, label: 'Xem tất cả' }}
					>
						{recent.items.length ? (
							<ul className={styles.cardRows}>
								{recent.items.map((item) => (
									<li key={item.id}>
										<Link
											href={`${routes.admin.inquiries}/${item.id}?status=NEW`}
											className={styles.cardRow}
										>
											<span className={`${styles.dot} mt-2`} aria-hidden="true" />
											<span className="min-w-0 flex-1">
												<span className="flex flex-wrap items-center gap-2">
													<span className="truncate font-semibold text-foreground">
														{item.name}
													</span>
													{item.inquiryType !== 'other' ? (
														<span className={pageStyles.topicTag}>
															{INQUIRY_TYPE_LABELS[item.inquiryType]}
														</span>
													) : null}
												</span>
												<span className={`${styles.meta} mt-0.5 block truncate`}>
													{excerpt(item.context)}
												</span>
											</span>
											<time
												dateTime={item.createdAt}
												title={adminDate(item.createdAt)}
												className={`${styles.meta} shrink-0 tabular-nums`}
											>
												{relativeTime(item.createdAt)}
											</time>
										</Link>
									</li>
								))}
							</ul>
						) : (
							<p className={styles.cardEmpty}>Không có liên hệ mới.</p>
						)}
					</AdminCard>

					<AdminCard
						title="Lớp đang dạy"
						count={activeClasses.total}
						action={{ href: routes.mySpaceTeaching, label: 'Tất cả lớp' }}
						footer={
							<>
								Active Recall: {vi(stats.activeRecall.decks)} bộ ·{' '}
								{vi(stats.activeRecall.published)} công khai
							</>
						}
					>
						{classes.length ? (
							<ul className={styles.cardRows}>
								{classes.map((row) => (
									<li key={row.id} className="flex items-center">
										<Link
											href={routes.mySpaceTeachingClass(row.id)}
											className={`${styles.cardRow} flex-1`}
										>
											<span className="min-w-0 flex-1">
												<span className="block truncate font-semibold text-foreground">
													{row.courseName}
												</span>
												<span className={`${styles.meta} mt-0.5 block truncate`}>
													{row.courseCode} · {row.classCode || `Nhóm ${row.groupNo}`} · {row.term}
												</span>
											</span>
											<span className={`${styles.meta} shrink-0 font-medium tabular-nums`}>
												{vi(row.students)} SV
											</span>
										</Link>
										{row.sharedSlug ? (
											<Link
												href={routes.teachingPublicClass(row.sharedSlug)}
												target="_blank"
												rel="noopener noreferrer"
												className={pageStyles.classRowAction}
											>
												Trang lớp
												<AdminIcon name="external" size={13} />
												<span className="sr-only"> của {row.courseName} (mở tab mới)</span>
											</Link>
										) : null}
									</li>
								))}
							</ul>
						) : (
							<p className={styles.cardEmpty}>Chưa có lớp đang hoạt động.</p>
						)}
					</AdminCard>
				</div>

				<AdminCard
					title={`Nhịp học tập (${pulse.days} ngày qua)`}
					action={{ href: routes.admin.learnAnalytics, label: 'Xem thống kê' }}
					footer="So sánh số người học thực tế với 7 ngày liền trước (theo giờ Việt Nam)."
				>
					<div className="overflow-x-auto">
						<table className={pageStyles.pulseTable}>
							<thead>
								<tr>
									<th>Kênh học tập</th>
									<th className={pageStyles.pulseRight}>Quy mô / Phiên</th>
									<th className={pageStyles.pulseRight}>Thời lượng</th>
									<th className={pageStyles.pulseRight}>Tương tác</th>
									<th className={pageStyles.pulseRight}>Người học ({pulse.days}N)</th>
								</tr>
							</thead>
							<tbody>
								<tr>
									<td>
										<Link href={routes.admin.learnAnalytics} className={styles.sender}>
											Khóa học tự học
										</Link>
									</td>
									<td className={`${pageStyles.pulseRight} text-foreground-secondary`}>
										{vi(pulse.learn.publishedCourses)} khóa đang mở
									</td>
									<td className={pageStyles.pulseRight}>
										{formatDuration(pulse.learn.totalSeconds)}
									</td>
									<td className={`${pageStyles.pulseRight} text-foreground-secondary`}>
										{vi(pulse.learn.completions)} lượt hoàn thành
									</td>
									<td className={pageStyles.pulseRight}>
										<span className="inline-flex items-center gap-2">
											<strong className="font-semibold text-foreground">
												{vi(pulse.learn.activeLearners)} người học
											</strong>
											<DeltaPill delta={learnDelta} />
										</span>
									</td>
								</tr>
								<tr>
									<td>
										<Link href={routes.admin.recallAnalytics} className={styles.sender}>
											Active Recall
										</Link>
									</td>
									<td className={`${pageStyles.pulseRight} text-foreground-secondary`}>
										{vi(pulse.recall.sessions)} phiên ôn
									</td>
									<td className={pageStyles.pulseRight}>
										{formatDuration(pulse.recall.totalSeconds)}
									</td>
									<td className={`${pageStyles.pulseRight} text-foreground-secondary`}>
										{vi(pulse.recall.reveals)} lượt mở đáp án
									</td>
									<td className={pageStyles.pulseRight}>
										<span className="inline-flex items-center gap-2">
											<strong className="font-semibold text-foreground">
												{vi(pulse.recall.learners)} khách đã học
											</strong>
											<DeltaPill delta={recallDelta} />
										</span>
									</td>
								</tr>
							</tbody>
						</table>
					</div>
				</AdminCard>
			</div>
		</div>
	);
}
