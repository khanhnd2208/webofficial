import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { Dialog, Sheet } from './Dialog';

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
