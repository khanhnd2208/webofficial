/** Calls from the booking pages. Every failure is a `BookingError` with a code to act on. */

import type { GuestChangeInput } from '../schemas';
import type { Availability, BookingMode, GuestBooking, GuestBookings } from '../types';

export class BookingError extends Error {
	constructor(
		message: string,
		/** The server's code, or OFFLINE when no answer came back. */
		readonly code: string,
	) {
		super(message);
		this.name = 'BookingError';
	}
}

async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
	let response: Response;
	let body: { ok?: boolean; data?: T; error?: string; code?: string };
	try {
		response = await fetch(`/api/booking/${path}`, {
			...init,
			cache: 'no-store',
			headers: init.body ? { 'Content-Type': 'application/json' } : undefined,
		});
		body = await response.json();
	} catch {
		throw new BookingError('Mất kết nối. Bạn kiểm tra mạng rồi thử lại nhé.', 'OFFLINE');
	}
	if (response.ok && body.ok) return body.data as T;
	if (response.status === 401) {
		throw new BookingError('Phiên đăng nhập đã hết. Bạn đăng nhập lại nhé.', 'SIGNED_OUT');
	}
	// The server may have saved before it failed, so this is handled like a lost answer.
	if (response.status >= 500) {
		throw new BookingError('Trang đang gặp trục trặc. Bạn thử lại sau ít phút nhé.', 'OFFLINE');
	}
	throw new BookingError(
		body.error ?? 'Không thực hiện được. Bạn thử lại nhé.',
		body.code ?? 'FAILED',
	);
}

export interface NewRequest {
	idempotencyKey: string;
	start: number;
	end: number;
	mode: BookingMode;
	suggestedPlace: string;
	note: string;
}

export const bookingApi = {
	availability: (moving: boolean) => call<Availability>(`availability${moving ? '?moving=1' : ''}`),
	mine: () => call<GuestBookings>('mine'),
	request: (input: NewRequest) =>
		call<GuestBooking>('requests', { method: 'POST', body: JSON.stringify(input) }),
	change: (id: string, input: GuestChangeInput) =>
		call<GuestBooking>(`requests/${id}`, { method: 'PATCH', body: JSON.stringify(input) }),
};
