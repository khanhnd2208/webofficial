import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import AdminShell from './AdminShell';
import { ArchiveBanner } from './ArchiveBanner';

const navigation = vi.hoisted(() => ({ pathname: '/admin' }));

vi.mock('next/navigation', () => ({
	usePathname: () => navigation.pathname,
}));

vi.mock('next-auth/react', () => ({
	useSession: () => ({ data: { user: { name: 'Admin', role: 'admin' } }, status: 'authenticated' }),
	signOut: vi.fn(),
}));

describe('ArchiveBanner', () => {
	it('warns that the module is archived and links back to main admin', () => {
		render(<ArchiveBanner />);
		expect(screen.getByTestId('archive-banner')).toHaveTextContent('Đã lưu trữ');
		expect(screen.getByTestId('archive-back-to-admin')).toHaveAttribute('href', '/admin');
	});
});

describe('AdminShell', () => {
	it('uses the main shell for the contact inbox', () => {
		navigation.pathname = '/admin/inquiries';
		render(
			<AdminShell>
				<p>Inbox workspace</p>
			</AdminShell>,
		);

		expect(screen.getByTestId('admin-shell')).toHaveAttribute('data-variant', 'main');
		expect(screen.queryByTestId('archive-banner')).not.toBeInTheDocument();
		expect(screen.queryByRole('link', { name: 'Trang công khai' })).not.toBeInTheDocument();
		expect(screen.getByRole('link', { name: /Thống kê Recall/ })).toHaveAttribute(
			'href',
			'/my-space/teaching/recall-analytics',
		);
		expect(screen.getByRole('link', { name: /Lớp & môn học/ })).toHaveAttribute(
			'href',
			'/my-space/teaching',
		);
		expect(screen.queryByRole('link', { name: 'Active Recall' })).not.toBeInTheDocument();
		expect(screen.getByTestId('admin-archive-link')).toHaveAttribute('href', '/admin/archive');
		expect(screen.queryByRole('link', { name: 'My Class' })).not.toBeInTheDocument();
		expect(screen.queryByRole('link', { name: 'Bài viết' })).not.toBeInTheDocument();
	});

	it('shows the number of new contact messages on the inbox entry', () => {
		navigation.pathname = '/admin';
		render(
			<AdminShell newInquiries={3}>
				<p>Overview</p>
			</AdminShell>,
		);

		expect(screen.getByRole('link', { name: /Hộp thư liên hệ/ })).toHaveTextContent('3 mới');
	});

	it('announces the new-message count when the sidebar is collapsed', () => {
		navigation.pathname = '/admin';
		render(
			<AdminShell sidebarCollapsed newInquiries={3}>
				<p>Overview</p>
			</AdminShell>,
		);

		expect(screen.getByRole('link', { name: 'Hộp thư liên hệ, 3 mới' })).toBeInTheDocument();
	});

	it('uses the archive shell with a warning when opening a paused module', () => {
		navigation.pathname = '/admin/posts';
		render(
			<AdminShell>
				<p>Posts workspace</p>
			</AdminShell>,
		);

		expect(screen.getByTestId('admin-shell')).toHaveAttribute('data-variant', 'archive');
		expect(screen.getByTestId('archive-banner')).toBeInTheDocument();
		expect(screen.getByTestId('archive-back-to-admin')).toHaveAttribute('href', '/admin');
		expect(screen.getByTestId('archive-sidebar-back')).toHaveAttribute('href', '/admin');
		expect(screen.getByRole('link', { name: 'Bài viết / Ghi chép' })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'My Class' })).toBeInTheDocument();
		expect(screen.queryByRole('link', { name: 'Teaching' })).not.toBeInTheDocument();
		expect(screen.queryByRole('link', { name: 'Active Recall' })).not.toBeInTheDocument();
	});

	it('keeps My Class local navigation inside the archive shell', () => {
		navigation.pathname = '/admin/my-class/courses';
		render(
			<AdminShell>
				<p>My Class studio</p>
			</AdminShell>,
		);

		expect(screen.getByTestId('admin-shell')).toHaveAttribute('data-variant', 'archive');
		expect(screen.getByRole('navigation', { name: 'Điều hướng mục' })).toBeInTheDocument();
		expect(screen.getByRole('link', { name: 'Khóa học' })).toHaveAttribute('aria-current', 'page');
	});

	it('shows the active section label in the mobile bar when away from overview', () => {
		navigation.pathname = '/admin/inquiries';
		render(
			<AdminShell newInquiries={2}>
				<p>Inbox workspace</p>
			</AdminShell>,
		);

		const mobileBar = screen.getByTestId('admin-menu-button').closest('header');
		expect(mobileBar).toHaveTextContent('Quản trị');
		expect(mobileBar).toHaveTextContent('Hộp thư liên hệ');
	});

	it('keeps legacy Active Recall admin URLs on the main shell', () => {
		navigation.pathname = '/admin/tools/active-recall/new';
		render(
			<AdminShell>
				<p>New deck</p>
			</AdminShell>,
		);

		expect(screen.getByTestId('admin-shell')).toHaveAttribute('data-variant', 'main');
		expect(screen.queryByRole('link', { name: 'Active Recall' })).not.toBeInTheDocument();
		expect(screen.getByRole('link', { name: /^Hộp thư liên hệ/ })).toBeInTheDocument();
	});
});
