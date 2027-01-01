import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AdminApiError } from '@/lib/admin/client';

import { atTime } from '../testing/clock';
import { adminBookingOf, DAY, overviewOf } from '../testing/fixtures';
import type { AdminOverview } from '../types';
import BookingStudio from './BookingStudio';

const api = vi.hoisted(() => ({
	overview: vi.fn(),
	open: vi.fn(),
	setAccepting: vi.fn(),
	addWindow: vi.fn(),
	addBusy: vi.fn(),
	updateWindow: vi.fn(),
	removeWindow: vi.fn(),
	decide: vi.fn(),
}));
vi.mock('./studioApi', () => ({ studioApi: api }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const lan = adminBookingOf('Lan', '09:00', '10:00');
const minh = adminBookingOf('Minh', '09:30', '10:30', { mode: 'IN_PERSON' });

function show(data: AdminOverview) {
	api.overview.mockResolvedValue(data);
	render(<BookingStudio initial={data} email="chu@example.com" />);
}
const openRequest = (name: string) => {
	const list = screen.getByRole('region', { name: 'Danh sách lịch hẹn' });
	fireEvent.click(within(list).getByRole('button', { name: new RegExp(name) }));
};
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

beforeEach(() => {
	vi.clearAllMocks();
	vi.stubGlobal(
		'matchMedia',
		vi.fn(() => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() })),
	);
	for (const call of Object.values(api)) call.mockResolvedValue({});
});

describe('turning booking on', () => {
	it('says who will be the owner first', async () => {
		show(overviewOf({ schedule: null }));
		expect(screen.getByText('chu@example.com')).toBeInTheDocument();
		click('Bật đặt lịch');
		await waitFor(() => expect(api.open).toHaveBeenCalledOnce());
	});

	it('gives another admin nothing to press', () => {
		show(overviewOf({ schedule: null, isOwner: false }));
		expect(screen.queryByRole('button')).not.toBeInTheDocument();
	});
});

describe('answering requests', () => {
	it('approves at once when nobody else asked for the time', async () => {
		show(overviewOf({ waiting: [lan], week: [lan] }));
		openRequest('Lan');
		fireEvent.change(screen.getByLabelText('Link họp'), {
			target: { value: ' https://meet.example.com/a ' },
		});
		click('Duyệt');
		await waitFor(() =>
			expect(api.decide).toHaveBeenCalledWith('Lan', {
				action: 'approve',
				version: 1,
				mode: 'ONLINE',
				place: 'https://meet.example.com/a',
			}),
		);
		await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
	});

	it('offers the last meeting link again instead of asking for it', async () => {
		const earlier = adminBookingOf('Hà', '14:00', '15:00', {
			state: 'CONFIRMED',
			place: 'https://meet.example.com/room',
		});
		show(overviewOf({ waiting: [lan], upcoming: [earlier], week: [lan, earlier] }));
		openRequest('Lan');
		expect(screen.getByLabelText('Link họp')).toHaveValue('');
		click('https://meet.example.com/room');
		expect(screen.getByLabelText('Link họp')).toHaveValue('https://meet.example.com/room');
	});

	it('says how many others will be told before approving over them', async () => {
		show(overviewOf({ waiting: [lan, minh], week: [lan, minh] }));
		openRequest('Lan');
		click('Duyệt');
		const accept = await screen.findByTestId('admin-confirm-accept');
		expect(screen.getByText(/^1 yêu cầu khác trùng giờ sẽ nhận thông báo/)).toBeInTheDocument();
		expect(api.decide).not.toHaveBeenCalled();
		fireEvent.click(accept);
		await waitFor(() => expect(api.decide).toHaveBeenCalledOnce());
	});

	it('keeps the request open with the reason when the server refuses', async () => {
		show(overviewOf({ waiting: [lan], week: [lan] }));
		api.decide.mockRejectedValue(new AdminApiError('Yêu cầu vừa thay đổi.', { status: 409 }));
		openRequest('Lan');
		click('Duyệt');
		expect(await screen.findByRole('alert')).toHaveTextContent('Yêu cầu vừa thay đổi.');
		expect(api.overview).toHaveBeenCalled();
	});

	it('frees the time only if asked when cancelling an appointment', async () => {
		const agreed = adminBookingOf('Hà', '09:00', '10:00', { state: 'CONFIRMED' });
		show(overviewOf({ upcoming: [agreed], week: [agreed] }));
		expect(screen.getByText('Chưa có link')).toBeInTheDocument();
		openRequest('Hà');
		click('Hủy lịch hẹn');
		fireEvent.click(screen.getByRole('checkbox', { name: /Bỏ luôn giờ này/ }));
		click('Hủy và báo khách');
		await waitFor(() =>
			expect(api.decide).toHaveBeenCalledWith(
				'Hà',
				expect.objectContaining({ action: 'cancel', removeTime: false }),
			),
		);
	});
});

describe('free time without a mouse', () => {
	it('previews availability after subtracting busy time and lets owners edit covered windows', () => {
		const initial = overviewOf();
		const held = adminBookingOf('Hà', '10:00', '11:00', { state: 'CONFIRMED' });
		const block = {
			id: 'b',
			blocked: true,
			startAt: new Date(atTime(DAY, '09:00')).toISOString(),
			endAt: held.startAt,
		};
		show({ ...initial, windows: [...initial.windows, block], week: [held] });
		fireEvent.click(screen.getByText(/Khách có thể đặt · 1 giờ/));
		expect(screen.getByText('11:00 – 12:00')).toBeVisible();
		fireEvent.click(screen.getByText('Sửa 2 khung giờ'));
		fireEvent.click(screen.getByRole('button', { name: /Mở.*09:00 – 12:00/ }));
		expect(screen.getByRole('dialog', { name: 'Sửa giờ trống' })).toBeVisible();
	});
	it('blocks a weekly time before opening any windows', async () => {
		show(overviewOf());
		click('Thêm giờ');
		click('Giờ bận');
		fireEvent.change(screen.getByLabelText('Ngày'), { target: { value: DAY } });
		fireEvent.change(screen.getByLabelText('Từ'), { target: { value: '09:00' } });
		fireEvent.change(screen.getByLabelText('Lặp lại'), { target: { value: '3' } });
		click('Chặn giờ này');
		await waitFor(() =>
			expect(api.addBusy).toHaveBeenCalledWith(atTime(DAY, '09:00'), atTime(DAY, '10:00'), 3),
		);
	});
	it('adds a repeating window from the form', async () => {
		show(overviewOf());
		click('Thêm giờ');
		fireEvent.change(screen.getByLabelText('Ngày'), { target: { value: DAY } });
		fireEvent.change(screen.getByLabelText('Từ'), { target: { value: '14:00' } });
		expect(screen.getByLabelText('Đến')).toHaveValue('15:00');
		fireEvent.change(screen.getByLabelText('Đến'), { target: { value: '13:00' } });
		expect(screen.getByRole('alert')).toHaveTextContent('Giờ kết thúc phải sau');
		fireEvent.change(screen.getByLabelText('Đến'), { target: { value: '24:00' } });
		fireEvent.change(screen.getByLabelText('Lặp lại'), { target: { value: '4' } });
		click('Mở giờ trống');
		await waitFor(() =>
			expect(api.addWindow).toHaveBeenCalledWith(atTime(DAY, '14:00'), atTime(DAY, '24:00'), 4),
		);
	});

	it('removes one window, or it and the weeks after', async () => {
		show(overviewOf());
		fireEvent.click(screen.getByRole('button', { name: /^Giờ trống 09:00 – 12:00/ }));
		click('Bỏ cả các tuần sau');
		expect(api.removeWindow).not.toHaveBeenCalled();
		click('Bỏ các khung giờ');
		await waitFor(() => expect(api.removeWindow).toHaveBeenCalledWith('w1', true));
	});
});
