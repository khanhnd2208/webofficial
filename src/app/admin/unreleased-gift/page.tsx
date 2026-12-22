import { AdminEmptyState, AdminPageHeader } from '@/components/admin/AdminPageHeader';
import {
	AdminBadge,
	AdminKpiStrip,
	AdminLink,
	AdminStat,
} from '@/components/admin/AdminPrimitives';
import styles from '@/components/admin/AdminStudio.module.css';
import { routes } from '@/config/routes';
import { feedbackSummary, RATING_LABELS } from '@/features/unreleased-gift/domain/report';
import { listFeedback } from '@/features/unreleased-gift/services/feedbackService';
import { UNRELEASED_IS_CLOSED } from '@/features/unreleased-quiz/availability';

import { requireAdmin } from '../requireAdmin';

export const dynamic = 'force-dynamic';

const timeFormatter = new Intl.DateTimeFormat('vi-VN', {
	timeZone: 'Asia/Ho_Chi_Minh',
	day: '2-digit',
	month: '2-digit',
	year: 'numeric',
	hour: '2-digit',
	minute: '2-digit',
});

export default async function UnreleasedGiftAdminPage() {
	const denied = await requireAdmin();
	if (denied) return denied;

	const rows = await listFeedback();
	const summary = feedbackSummary(rows);
	const average = (value: number | null) => (value === null ? '—' : `${value.toFixed(1)}/10`);

	return (
		<div className={`${styles.page} ${styles.wide}`}>
			<AdminPageHeader
				title="Đánh giá UNRELEASED"
				badge={
					<AdminBadge tone="neutral" dot>
						{UNRELEASED_IS_CLOSED ? 'Đã đóng sự kiện' : 'Đang mở'}
					</AdminBadge>
				}
				description="Ba điểm số và nhận xét ẩn danh sau workshop. Không lưu tên, email hay IP."
				actions={
					<>
						<a
							href={routes.admin.unreleasedGiftExport}
							className={`${styles.button} ${styles.secondary} ${styles.buttonSm}`}
						>
							Tải CSV
						</a>
						<AdminLink href={routes.unreleasedGift} icon="external" tone="quiet" size="sm" external>
							{UNRELEASED_IS_CLOSED ? 'Xem trang thông báo' : 'Mở khảo sát'}
						</AdminLink>
					</>
				}
			/>

			{summary.count === 0 ? (
				<AdminEmptyState
					icon="analytics"
					title="Chưa có đánh giá"
					description="Điểm số và nhận xét sẽ hiện ở đây khi người đầu tiên hoàn thành khảo sát."
				/>
			) : (
				<div className={styles.stack}>
					<AdminKpiStrip columns={4} ariaLabel="Tổng quan">
						<AdminStat
							label="Lượt đánh giá"
							value={String(summary.count)}
							note={`${summary.comments} lượt kèm nhận xét`}
						/>
						{(Object.keys(RATING_LABELS) as (keyof typeof RATING_LABELS)[]).map((key) => (
							<AdminStat
								key={key}
								label={RATING_LABELS[key]}
								value={average(summary.averages[key])}
								note="Điểm trung bình"
							/>
						))}
					</AdminKpiStrip>

					<section>
						<div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
							<h2 className="text-sm font-semibold text-foreground">Nhận xét gần nhất</h2>
							<p className={styles.meta}>
								{summary.comments} đánh giá có nhận xét · Tải CSV để xem toàn bộ
							</p>
						</div>
						<div className="grid gap-3 lg:grid-cols-2">
							{rows.slice(0, 50).map((row) => (
								<article key={row.id} className={styles.panel}>
									<div className="flex flex-wrap items-center justify-between gap-2">
										<div className="flex flex-wrap gap-1.5">
											<AdminBadge tone="accent">Tổng quan {row.overall}/10</AdminBadge>
											<AdminBadge>Hữu ích {row.usefulness}/10</AdminBadge>
											<AdminBadge>Dễ hiểu {row.clarity}/10</AdminBadge>
										</div>
										<time className={`${styles.meta} tabular-nums`}>
											{timeFormatter.format(row.createdAt)}
										</time>
									</div>
									<p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-foreground">
										{row.comment || <span className="text-muted">Không để lại nhận xét.</span>}
									</p>
								</article>
							))}
						</div>
					</section>
				</div>
			)}
		</div>
	);
}
