import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Dialog, Sheet, Toast } from './Dialog';

beforeEach(() => {
	Object.defineProperty(window.HTMLDialogElement.prototype, 'showModal', {
		configurable: true,
		value: vi.fn(function (this: HTMLDialogElement) {
			this.setAttribute('open', '');
		}),
	});
	Object.defineProperty(window.HTMLDialogElement.prototype, 'close', {
		configurable: true,
		value: vi.fn(function (this: HTMLDialogElement) {
			this.removeAttribute('open');
		}),
	});
});

describe('Dialog and Sheet heading accessibility', () => {
	it('renders no hidden h2 into the DOM while closed', () => {
		const { container } = render(
			<>
				<Dialog open={false} onClose={vi.fn()} title="Hộp thoại ẩn">
					<p>Nội dung</p>
				</Dialog>
				<Sheet open={false} onClose={vi.fn()} title="Gửi lời nhắn">
					<p>Biểu mẫu</p>
				</Sheet>
				<Sheet open={false} onClose={vi.fn()} title="">
					<p>Rỗng</p>
				</Sheet>
			</>,
		);

		expect(container.querySelectorAll('h2')).toHaveLength(0);
		expect(screen.queryAllByRole('heading', { hidden: true })).toHaveLength(0);
	});

	it('renders the heading when opened and removes it cleanly when closed', () => {
		const { rerender, container } = render(
			<Sheet open={false} onClose={vi.fn()} title="Gửi lời nhắn">
				<p>Nội dung hộp thoại</p>
			</Sheet>,
		);

		expect(container.querySelector('h2')).toBeNull();

		rerender(
			<Sheet open onClose={vi.fn()} title="Gửi lời nhắn">
				<p>Nội dung hộp thoại</p>
			</Sheet>,
		);
		expect(screen.getByRole('heading', { level: 2, name: 'Gửi lời nhắn' })).toBeVisible();
		expect(screen.getByText('Nội dung hộp thoại')).toBeVisible();

		rerender(
			<Sheet open={false} onClose={vi.fn()} title="Gửi lời nhắn">
				<p>Nội dung hộp thoại</p>
			</Sheet>,
		);
		expect(container.querySelector('h2')).toBeNull();
	});
});

describe('Toast', () => {
	afterEach(() => vi.useRealTimers());

	it('closes itself, and gives a new message its own full time', () => {
		vi.useFakeTimers();
		const onDismiss = vi.fn();
		// A new handler on every render, as callers pass it, must not restart the clock.
		const toast = (message: string) => (
			<Toast message={message} visible onDismiss={() => onDismiss(message)} />
		);
		const { rerender } = render(toast('Đã lưu'));
		act(() => vi.advanceTimersByTime(3000));
		rerender(toast('Đã lưu'));
		rerender(toast('Đã xóa'));
		act(() => vi.advanceTimersByTime(3000));
		expect(onDismiss).not.toHaveBeenCalled();
		rerender(toast('Đã xóa'));
		act(() => vi.advanceTimersByTime(200));
		expect(onDismiss).toHaveBeenCalledExactlyOnceWith('Đã xóa');
	});
});
