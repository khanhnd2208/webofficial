import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { atTime } from '../testing/clock';
import { availabilityOf, bookingOf, DAY, NOW } from '../testing/fixtures';
import type { Availability, GuestBookings } from '../types';
import { BookingError } from './bookingClient';
import BookingDesk from './BookingDesk';

const mocks = vi.hoisted(() => ({
	push: vi.fn(),
	availability: vi.fn(),
	mine: vi.fn(),
	request: vi.fn(),
	change: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('@/components/contact', () => ({ ContactLink: () => <a href="/ve-toi">Gửi lời nhắn</a> }));
vi.mock('@/app/dang-nhap/sign-in-with-google-button', () => ({
	default: ({ redirectTo }: { redirectTo: string }) => <a href={redirectTo}>Google</a>,
}));
vi.mock('./bookingClient', async (original) => ({
	...(await original<typeof import('./bookingClient')>()),
	bookingApi: {
		availability: mocks.availability,
		mine: mocks.mine,
		request: mocks.request,
		change: mocks.change,
	},
}));

const FREE = availabilityOf(['09:00', '09:30', '10:00', '14:00']);
const NOTHING: GuestBookings = { current: null, past: [] };
const CHOICE = { start: atTime(DAY, '09:00'), end: atTime(DAY, '10:00') };

function open({
	page = 'book',
	account = 'lan@example.com',
	availability = FREE,
	bookings = NOTHING,
	choice = null,
}: {
	page?: 'book' | 'mine';
	account?: string | null;
	availability?: Availability | null;
	bookings?: GuestBookings | null;
	choice?: typeof CHOICE | null;
} = {}) {
	return render(
		<BookingDesk
			page={page}
			account={account}
			serverNow={NOW}
			initialAvailability={availability}
			initialBookings={bookings}
			initialChoice={choice}
		/>,
	);
}

const tile = (name: string) => screen.getByRole('button', { name });
const send = () => fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu đặt lịch' }));

beforeEach(() => {
	vi.clearAllMocks();
	mocks.availability.mockResolvedValue(FREE);
	mocks.mine.mockResolvedValue(NOTHING);
});

describe('choosing a time', () => {
	it('only offers consecutive starts for a chosen duration', () => {
		open();
		fireEvent.click(tile('60 phút'));
		expect(screen.queryByRole('button', { name: '14:00 đến 15:00' })).toBeNull();
		fireEvent.click(tile('09:30 đến 10:30'));
		expect(screen.getByText('09:30 – 10:30')).toBeVisible();
		fireEvent.click(tile('90 phút'));
		expect(tile('09:00 đến 10:30')).toHaveAttribute('aria-pressed', 'false');
	});
	it('never leaves a previous week selected in an empty week', () => {
		open();
		fireEvent.click(tile('09:00 đến 09:30'));
		fireEvent.click(tile('7 ngày sau'));
		expect(screen.queryByRole('button', { name: 'Tiếp tục' })).toBeNull();
		expect(screen.queryByRole('button', { name: '09:00 đến 09:30' })).toBeNull();
		fireEvent.click(screen.getByRole('button', { name: /Đến ngày còn trống/ }));
		expect(tile('09:00 đến 09:30')).toBeEnabled();
	});
	it('grows with neighbouring half-hours and starts over with one that is apart', () => {
		open();
		fireEvent.click(tile('09:00 đến 09:30'));
		fireEvent.click(tile('09:30 đến 10:00'));
		expect(screen.getByText('09:00 – 10:00')).toBeInTheDocument();
		fireEvent.click(tile('14:00 đến 14:30'));
		expect(screen.getByText('14:00 – 14:30')).toBeInTheDocument();
		expect(tile('09:00 đến 09:30')).toHaveAttribute('aria-pressed', 'false');
	});

	it('carries the chosen time through sign-in', () => {
		open({ account: null });
		fireEvent.click(tile('10:00 đến 10:30'));
		const href = screen.getByRole('link', { name: 'Google' }).getAttribute('href')!;
		expect(new URL(href, 'http://localhost').searchParams.get('gio')).toBe('2027-01-13T10:00');
	});

	it('goes straight to the request when the time is brought back, unless it has gone', () => {
		const { unmount } = open({ choice: CHOICE });
		expect(screen.getByRole('heading', { name: 'Kiểm tra yêu cầu' })).toBeInTheDocument();
		unmount();
		open({ choice: CHOICE, availability: availabilityOf(['14:00']) });
		expect(screen.getByRole('alert')).toHaveTextContent('không còn trống');
		expect(tile('14:00 đến 14:30')).toBeInTheDocument();
	});
});

describe('sending the request', () => {
	it('shows it as waiting', async () => {
		mocks.request.mockResolvedValue(bookingOf('09:00', '10:00'));
		open({ choice: CHOICE });
		send();
		const heading = await screen.findByRole('heading', { name: 'Đã gửi yêu cầu' });
		await waitFor(() => expect(heading).toHaveFocus());
		expect(screen.getByText(/chưa được giữ riêng cho bạn/)).toBeInTheDocument();
	});

	it.each(['response', 'later refresh'])(
		'starts a new request after cancellation when first saved via %s',
		async (via) => {
			const pending = bookingOf('09:00', '10:00');
			mocks.request.mockResolvedValue(pending);
			mocks.change.mockResolvedValue({ ...pending, state: 'CANCELLED' });
			if (via === 'later refresh') {
				const offline = new BookingError('Mất kết nối.', 'OFFLINE');
				mocks.request.mockRejectedValueOnce(offline);
				mocks.mine
					.mockRejectedValueOnce(offline)
					.mockResolvedValueOnce({ current: pending, past: [] });
			}
			open({ choice: CHOICE });
			send();
			if (via === 'later refresh') {
				await screen.findByRole('alert');
				await waitFor(() => expect(tile('Gửi yêu cầu đặt lịch')).toBeEnabled());
				fireEvent(document, new Event('visibilitychange'));
			}
			fireEvent.click(await screen.findByRole('button', { name: 'Hủy yêu cầu' }));
			fireEvent.click(tile('Hủy lịch'));
			await screen.findByText('Đã hủy lịch hẹn.');
			fireEvent.click(tile('09:00 đến 09:30'));
			fireEvent.click(tile('09:30 đến 10:00'));
			fireEvent.click(tile('Tiếp tục'));
			send();
			await screen.findByRole('heading', { name: 'Đã gửi yêu cầu' });
			const [[first], [second]] = mocks.request.mock.calls;
			expect(second.idempotencyKey).not.toBe(first.idempotencyKey);
		},
	);

	it('keeps the words and the key when offline, so sending again cannot ask twice', async () => {
		mocks.request.mockRejectedValue(new BookingError('Mất kết nối.', 'OFFLINE'));
		mocks.mine.mockRejectedValue(new BookingError('Mất kết nối.', 'OFFLINE'));
		open({ choice: CHOICE });
		fireEvent.change(screen.getByLabelText(/Bạn muốn trao đổi/), {
			target: { value: 'Chào thầy' },
		});
		send();
		expect(await screen.findByRole('alert')).toHaveTextContent('Mất kết nối');
		send();
		await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(2));
		const [[first], [second]] = mocks.request.mock.calls;
		expect(second).toEqual(first);
		await waitFor(() =>
			expect(screen.getByLabelText(/Bạn muốn trao đổi/)).toHaveValue('Chào thầy'),
		);

		fireEvent.change(screen.getByLabelText(/Bạn muốn trao đổi/), { target: { value: 'Khác' } });
		send();
		await waitFor(() => expect(mocks.request).toHaveBeenCalledTimes(3));
		expect(mocks.request.mock.calls[2][0].idempotencyKey).not.toBe(first.idempotencyKey);
	});

	it('returns to the calendar without the time someone else was given', async () => {
		mocks.request.mockRejectedValue(new BookingError('Giờ này không còn trống.', 'SLOT_TAKEN'));
		mocks.availability.mockResolvedValue(availabilityOf(['14:00']));
		open({ choice: CHOICE });
		send();
		expect(await screen.findByRole('button', { name: '14:00 đến 14:30' })).toBeInTheDocument();
		expect(screen.getByRole('alert')).toHaveTextContent('không còn trống');
		expect(screen.queryByRole('button', { name: '09:00 đến 09:30' })).not.toBeInTheDocument();
	});

	it('asks to sign in again, with the time still chosen, when the session has ended', async () => {
		mocks.request.mockRejectedValue(new BookingError('Phiên đăng nhập đã hết.', 'SIGNED_OUT'));
		open({ choice: CHOICE });
		send();
		expect(await screen.findByRole('link', { name: 'Google' })).toBeInTheDocument();
		expect(screen.getByText('09:00 – 10:00')).toBeInTheDocument();
		expect(screen.queryByText('lan@example.com')).not.toBeInTheDocument();
	});
});

describe('a booking still ahead', () => {
	const agreed = bookingOf('09:00', '10:00', {
		state: 'CONFIRMED',
		place: 'https://meet.example.com/abc',
	});

	it('comes before the calendar, and cancels only after asking', async () => {
		mocks.change.mockResolvedValue({ ...agreed, state: 'CANCELLED', closedBy: 'GUEST' });
		open({ bookings: { current: agreed, past: [] } });
		expect(screen.getByRole('link', { name: agreed.place! })).toHaveAttribute('href', agreed.place);
		fireEvent.click(screen.getByRole('button', { name: 'Hủy lịch hẹn' }));
		expect(mocks.change).not.toHaveBeenCalled();
		expect(screen.getByRole('button', { name: 'Giữ lại' })).toHaveFocus();
		fireEvent.click(screen.getByRole('button', { name: 'Hủy lịch' }));
		expect(await screen.findByText('Đã hủy lịch hẹn.')).toBeInTheDocument();
		expect(mocks.change).toHaveBeenCalledWith(agreed.id, { action: 'cancel', version: 1 });
	});

	it('does not offer a move while no new time can be asked for', () => {
		open({
			bookings: { current: agreed, past: [] },
			availability: availabilityOf([], { accepting: false }),
		});
		expect(screen.queryByRole('button', { name: 'Đổi giờ' })).not.toBeInTheDocument();
		expect(screen.getByRole('button', { name: 'Hủy lịch hẹn' })).toBeInTheDocument();
	});
});

describe('when there is nothing to choose', () => {
	it.each([
		['paused', availabilityOf(['09:00'], { accepting: false }), 'Hiện tôi chưa nhận lịch mới'],
		['full', availabilityOf([]), 'Bốn tuần tới chưa có giờ trống'],
		['unreadable', null, 'Chưa tải được lịch'],
	])('says so: %s', (_name, availability, title) => {
		open({ availability });
		expect(screen.getByRole('heading', { name: title })).toBeInTheDocument();
	});

	it('does not claim there are no appointments when they could not be read', () => {
		open({ page: 'mine', bookings: null });
		expect(screen.getByRole('heading', { name: 'Chưa tải được lịch' })).toBeInTheDocument();
	});
});
