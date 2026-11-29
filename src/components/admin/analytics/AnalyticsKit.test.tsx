import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
	AnalyticsDetailDrawer,
	AnalyticsDistributionCard,
	AnalyticsInsights,
	AnalyticsKpiGrid,
	AnalyticsMethodology,
	AnalyticsRhythmCard,
	AnalyticsTabs,
	AnalyticsTrendChart,
	formatDuration,
	formatNumber,
} from './index';

vi.mock('next/navigation', () => ({
	useRouter: () => ({ push: vi.fn() }),
}));

afterEach(cleanup);

describe('Shared Analytics UI Kit', () => {
	it('renders KPI cards with period deltas and actionable insights', async () => {
		const onAction = vi.fn();
		const user = userEvent.setup();

		render(
			<>
				<AnalyticsKpiGrid
					items={[
						{
							id: 'learners',
							label: 'Người học thực tế',
							value: '24',
							note: '80% tài khoản mở',
							current: 24,
							previous: 20,
						},
					]}
				/>
				<AnalyticsInsights
					items={[
						{
							id: 'drop',
							tone: 'warning',
							title: 'Điểm rơi mạnh nhất ở Bài 2',
							detail: 'Giảm 50% người đọc so với Bài 1.',
							action: { label: 'Xem phễu bài giảng', onClick: onAction },
						},
					]}
				/>
			</>,
		);

		expect(screen.getByText('Người học thực tế')).toBeInTheDocument();
		expect(screen.getByText('+20%')).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: /Xem phễu bài giảng/ }));
		expect(onAction).toHaveBeenCalledTimes(1);
	});

	it('switches trend chart metrics and toggles between chart and table view', async () => {
		const user = userEvent.setup();
		render(
			<AnalyticsTrendChart
				title="Xu hướng học tập"
				points={[
					{ day: '2026-11-28', values: { learners: 4, seconds: 600 } },
					{ day: '2026-11-29', values: { learners: 9, seconds: 1800 } },
				]}
				metrics={[
					{ key: 'learners', label: 'Người học', formatValue: formatNumber },
					{ key: 'seconds', label: 'Thời lượng', formatValue: formatDuration },
				]}
			/>,
		);

		expect(screen.getByRole('img', { name: /Xu hướng học tập/ })).toBeInTheDocument();
		await user.click(screen.getByRole('button', { name: 'Thời lượng' }));
		expect(screen.getAllByText(/30 phút/).length).toBeGreaterThan(0);
		await user.click(screen.getByRole('button', { name: 'Bảng ngày' }));
		expect(screen.getByRole('table')).toBeInTheDocument();
		expect(screen.getByText('10 phút')).toBeInTheDocument();
	});

	it('renders rhythm, distribution, methodology toggle, tabs, and detail drawer', async () => {
		const onClose = vi.fn();
		const onTab = vi.fn();
		const user = userEvent.setup();

		render(
			<>
				<AnalyticsRhythmCard
					rhythm={{ weekdays: [2, 5, 1, 0, 0, 0, 0], slots: [1, 1, 2, 4, 0], total: 8 }}
				/>
				<AnalyticsDistributionCard
					title="Phân bố tiến độ"
					rows={[
						{ id: 'done', label: 'Hoàn thành', count: 6, tone: 'success' },
						{ id: 'mid', label: 'Đang học', count: 4 },
					]}
				/>
				<AnalyticsMethodology items={['Dữ liệu tính theo giờ Việt Nam.']} />
				<AnalyticsTabs
					tabs={[
						{ id: 'overview', label: 'Tổng quan' },
						{ id: 'learners', label: 'Học viên', count: 10 },
					]}
					activeId="overview"
					onSelect={onTab}
				/>
				<AnalyticsDetailDrawer open title="Chi tiết học viên" subtitle="an@test" onClose={onClose}>
					<p>Nội dung chi tiết</p>
				</AnalyticsDetailDrawer>
			</>,
		);

		expect(screen.getByText(/Cao điểm: T3 · Tối/)).toBeInTheDocument();
		expect(screen.getByText(/60%/)).toBeInTheDocument();

		await user.click(screen.getByRole('button', { name: 'Cách tính số liệu' }));
		expect(screen.getByText('Dữ liệu tính theo giờ Việt Nam.')).toBeInTheDocument();

		await user.click(screen.getByRole('tab', { name: /Học viên/ }));
		expect(onTab).toHaveBeenCalledWith('learners');

		expect(screen.getByRole('dialog', { name: 'Chi tiết học viên' })).toBeInTheDocument();
		await user.keyboard('{Escape}');
		expect(onClose).toHaveBeenCalledTimes(1);
	});
});
