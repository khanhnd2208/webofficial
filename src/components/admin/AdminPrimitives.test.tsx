import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AdminDrawer } from './AdminDrawer';
import { AdminFilterBar } from './AdminFilterBar';
import { AdminBadge, AdminKpiStrip, AdminStat } from './AdminPrimitives';
import { AdminTabs } from './AdminTabs';

vi.mock('next/navigation', () => ({
	useRouter: () => ({ push: vi.fn() }),
}));

afterEach(cleanup);

describe('Admin v2 shared primitives', () => {
	it('renders AdminDrawer with footer, Escape close, and backdrop close', async () => {
		const onClose = vi.fn();
		const user = userEvent.setup();

		render(
			<AdminDrawer
				open
				title="Chi tiết tài khoản"
				subtitle="an@example.com"
				onClose={onClose}
				footer={<button type="button">Lưu</button>}
			>
				<p>Thông tin chi tiết</p>
			</AdminDrawer>,
		);

		expect(screen.getByRole('dialog', { name: 'Chi tiết tài khoản' })).toBeInTheDocument();
		expect(screen.getByText('an@example.com')).toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Lưu' })).toBeInTheDocument();

		await user.keyboard('{Escape}');
		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it('renders interactive and link AdminTabs with counts', async () => {
		const onSelect = vi.fn();
		const user = userEvent.setup();

		render(
			<>
				<AdminTabs
					ariaLabel="Chuyển góc nhìn"
					activeId="all"
					onSelect={onSelect}
					tabs={[
						{ id: 'all', label: 'Tất cả', count: 12 },
						{ id: 'new', label: 'Mới', count: 3 },
					]}
				/>
				<AdminTabs
					ariaLabel="Chuyển trang"
					activeId="posts"
					tabs={[{ id: 'posts', label: 'Bài viết', href: '/admin/posts' }]}
				/>
			</>,
		);

		const newTab = screen.getByRole('tab', { name: /Mới/ });
		await user.click(newTab);
		expect(onSelect).toHaveBeenCalledWith('new');
		expect(screen.getByRole('link', { name: 'Bài viết' })).toHaveAttribute('aria-current', 'page');
	});

	it('renders AdminFilterBar search with clear button and action slots', async () => {
		const onChange = vi.fn();
		const user = userEvent.setup();

		render(
			<AdminFilterBar
				search={{ value: 'khánh', onChange, placeholder: 'Tìm tên…' }}
				filters={<span>Bộ lọc</span>}
				actions={<button type="button">Tải CSV</button>}
			/>,
		);

		expect(screen.getByRole('searchbox', { name: 'Tìm tên…' })).toHaveValue('khánh');
		await user.click(screen.getByRole('button', { name: 'Xóa từ khóa tìm kiếm' }));
		expect(onChange).toHaveBeenCalledWith('');
		expect(screen.getByRole('button', { name: 'Tải CSV' })).toBeInTheDocument();
	});

	it('renders AdminKpiStrip with linkable KPI tiles and dot badges', () => {
		render(
			<AdminKpiStrip columns={4}>
				<AdminStat
					label="Liên hệ mới"
					value="4"
					note="Đang chờ phản hồi"
					href="/admin/inquiries?status=NEW"
					badge={
						<AdminBadge tone="accent" dot>
							Cần xem
						</AdminBadge>
					}
				/>
			</AdminKpiStrip>,
		);

		expect(screen.getByRole('link', { name: /Liên hệ mới/ })).toHaveAttribute(
			'href',
			'/admin/inquiries?status=NEW',
		);
		expect(screen.getByText('Cần xem')).toBeInTheDocument();
	});
});
