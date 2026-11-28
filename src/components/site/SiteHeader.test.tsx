import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import SiteHeader from './SiteHeader';

const pathname = vi.hoisted(() => ({ current: '/chinh-sach/bao-mat' }));
const observer = vi.hoisted(() => ({
	callback: null as ((entries: Array<{ isIntersecting: boolean }>) => void) | null,
}));

vi.mock('next/navigation', () => ({
	usePathname: () => pathname.current,
	useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('next-auth/react', () => ({
	useSession: () => ({ data: null, status: 'unauthenticated' }),
}));
vi.mock('@/lib/auth/startGoogleSignIn', () => ({ startGoogleSignIn: vi.fn() }));

beforeEach(() => {
	pathname.current = '/chinh-sach/bao-mat';
	observer.callback = null;
	vi.stubGlobal(
		'IntersectionObserver',
		class {
			constructor(callback: (entries: Array<{ isIntersecting: boolean }>) => void) {
				observer.callback = callback;
			}
			observe() {}
			unobserve() {}
			disconnect() {}
			takeRecords() {
				return [];
			}
		},
	);
});

describe('SiteHeader', () => {
	it('renders the trail and marks the current page', () => {
		render(<SiteHeader />);
		expect(screen.getByTestId('site-header-home')).toHaveAttribute('href', '/muc-luc');
		expect(screen.getByRole('navigation', { name: 'Đường dẫn' })).toBeVisible();
		expect(screen.getByText('Chính sách')).toHaveAttribute('aria-current', 'page');
		const contact = screen.getByTestId('site-header-contact');
		expect(contact).toHaveTextContent('Nhắn tin');
		expect(contact).toHaveTextContent('Gửi lời nhắn');
	});

	it('links a detail page back to its parent and does not mark that parent as current', () => {
		pathname.current = '/tai-khoan/ho-so';
		render(<SiteHeader />);
		const parent = screen.getByRole('link', { name: 'Tài khoản' });
		expect(parent).toHaveAttribute('href', '/tai-khoan');
		expect(parent).not.toHaveAttribute('aria-current');
	});

	it('hides the contact action on the contact page', () => {
		pathname.current = '/lien-he';
		render(<SiteHeader />);
		expect(screen.queryByTestId('site-header-contact')).toBeNull();
		expect(screen.getByText('Về tôi')).toHaveAttribute('aria-current', 'page');
	});

	it.each(['/khoa-hoc', '/lop'])('shows the Học tập header and trail at %s', (path) => {
		pathname.current = path;
		render(<SiteHeader />);
		expect(screen.getByTestId('site-header-home')).toHaveAttribute('href', '/muc-luc');
		expect(screen.getByText('Học tập')).toHaveAttribute('aria-current', 'page');
	});

	it('floats the same header over the cover as over Mục lục', () => {
		pathname.current = '/';
		render(<SiteHeader />);
		const header = screen.getByTestId('site-header');
		expect(header.className).toContain('fixed');
		expect(screen.getByTestId('site-header-home')).toHaveAttribute('href', '/muc-luc');
		expect(screen.getByTestId('site-header-home')).not.toHaveAttribute('aria-current');
		expect(screen.getByTestId('site-header-contact')).toBeInTheDocument();
	});

	it('marks the wordmark as the current page on Mục lục', () => {
		pathname.current = '/muc-luc';
		render(<SiteHeader />);
		expect(screen.getByTestId('site-header-home')).toHaveAttribute('aria-current', 'page');
	});

	it('hides the sign-in chip and leaves the divider as last-child on /dang-nhap', () => {
		pathname.current = '/dang-nhap';
		render(<SiteHeader />);
		expect(screen.queryByTestId('site-auth-chip')).toBeNull();
		const divider = screen.getByTestId('site-header-divider');
		expect(divider.nextElementSibling).toBeNull();
		expect(divider.className).toContain('sm:not-last:block');
	});

	it('turns the bar to glass once the sentinel leaves the viewport', () => {
		render(<SiteHeader />);
		expect(screen.getByTestId('site-header')).toHaveAttribute('data-scrolled', 'false');
		act(() => {
			observer.callback?.([{ isIntersecting: false }]);
		});
		expect(screen.getByTestId('site-header')).toHaveAttribute('data-scrolled', 'true');
	});
});
