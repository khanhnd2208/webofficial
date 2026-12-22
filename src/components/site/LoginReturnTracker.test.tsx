import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import LoginReturnTracker from './LoginReturnTracker';

const push = vi.hoisted(() => vi.fn());
vi.mock('next/navigation', () => ({
	usePathname: () => window.location.pathname,
	useRouter: () => ({ push }),
}));
vi.mock('next-auth/react', () => ({ useSession: () => ({ status: 'unauthenticated' }) }));

describe('LoginReturnTracker', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		window.history.replaceState({}, '', '/khoa-hoc/quan-tri?ref=1#bai-2');
	});

	it('brings the visitor back to the page where they pressed Đăng nhập', () => {
		render(
			<>
				<LoginReturnTracker />
				<a href="/dang-nhap?from=%2F">Đăng nhập</a>
			</>,
		);
		fireEvent.click(screen.getByRole('link'));
		expect(push).toHaveBeenCalledWith(
			`/dang-nhap?from=${encodeURIComponent('/khoa-hoc/quan-tri?ref=1#bai-2')}`,
		);
	});

	it('keeps the destination of a link that names its own, such as a first lesson', () => {
		const href = `/dang-nhap?from=${encodeURIComponent('/khoa-hoc/quan-tri?s=1')}`;
		render(
			<>
				<LoginReturnTracker />
				<a href={href} data-login-to="">
					Đăng nhập để bắt đầu
				</a>
			</>,
		);
		window.addEventListener('click', (event) => event.preventDefault(), { once: true });
		fireEvent.click(screen.getByRole('link'));
		expect(push).not.toHaveBeenCalled();
		expect(screen.getByRole('link')).toHaveAttribute('href', href);
	});
});
