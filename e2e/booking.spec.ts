import { randomUUID } from 'node:crypto';

import {
	expect,
	test,
	type APIRequestContext,
	type Browser,
	type BrowserContextOptions,
	type Page,
} from '@playwright/test';

import type { AdminBooking } from '../src/features/booking/types';
import { addAdminSession, addStudentSession, createAdminRequest } from './helpers/adminSession';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
/** Midnight in Vietnam, far enough ahead that free time set by hand is unlikely to be there. */
const DAY_START = Math.floor((Date.now() + 7 * HOUR) / DAY) * DAY - 7 * HOUR + 23 * DAY;
const at = (hour: number) => DAY_START + hour * HOUR;
const DATE = new Date(DAY_START + 7 * HOUR).toISOString().slice(0, 10);

const run = randomUUID().slice(0, 8);
const guest = (name: string) => ({ sub: `e2e-booking-${run}-${name}`, name: `Khách ${name}` });

// One schedule for the whole site, so these take turns.
test.describe.configure({ mode: 'serial' });

let admin: APIRequestContext;
const windows: string[] = [];

async function data<T>(response: Awaited<ReturnType<APIRequestContext['get']>>): Promise<T> {
	expect(response.ok(), await response.text()).toBe(true);
	return ((await response.json()) as { data: T }).data;
}

/** Closes what test guests hold, also from a run that broke off, so a retry finds the time free. */
async function closeAppointments() {
	const { week } = await data<{ week: AdminBooking[] }>(
		await admin.get(`/api/admin/booking?week=${DATE}`),
	);
	for (const { id, version, state, email } of week) {
		if (!email.startsWith('e2e-booking-')) continue;
		const answer =
			state === 'PENDING' ? { action: 'decline' } : { action: 'cancel', removeTime: false };
		await admin.patch(`/api/admin/booking/appointments/${id}`, {
			data: { ...answer, version, message: '' },
		});
	}
}

test.beforeAll(async () => {
	admin = await createAdminRequest();
	await data(await admin.post('/api/admin/booking', { data: {} }));
	await data(await admin.patch('/api/admin/booking', { data: { accepting: true } }));
	await closeAppointments();
	for (const [from, to] of [
		[9, 12],
		[14, 16],
	]) {
		await data(
			await admin.post('/api/admin/booking/windows', {
				data: { start: at(from), end: at(to), weeks: 1 },
			}),
		);
	}
	const { windows: made } = await data<{ windows: { id: string; startAt: string }[] }>(
		await admin.get(`/api/admin/booking?week=${DATE}`),
	);
	windows.push(
		...made
			.filter(({ startAt }) => Date.parse(startAt) >= DAY_START && Date.parse(startAt) < at(24))
			.map(({ id }) => id),
	);
});

test.afterAll(async () => {
	await closeAppointments();
	for (const id of windows) {
		await admin.delete(`/api/admin/booking/windows/${id}`, { data: { following: false } });
	}
	await admin.dispose();
});

/** Short waits, so a wrong step fails in seconds. */
async function openAs(
	browser: Browser,
	who: { sub: string; name: string } | 'admin' | null,
	path: string,
	options: BrowserContextOptions = {},
): Promise<Page> {
	const context = await browser.newContext(options);
	if (who === 'admin') await addAdminSession(context);
	else if (who) await addStudentSession(context, who);
	const page = await context.newPage();
	page.setDefaultTimeout(10_000);
	await page.goto(path);
	return page;
}

/** The address that brings a chosen time back from signing in; the second value counts half-hours. */
const choiceAt = (from: number, halves: number) => {
	const start = new Date(at(from) + 7 * HOUR).toISOString().slice(0, 16);
	return `/dat-lich?gio=${encodeURIComponent(start)}&dai=${halves}`;
};

/** Turns to the test's day. The calendar opens on the first week that has free time. */
async function openDay(page: Page) {
	const [, month, date] = DATE.split('-').map(Number);
	const day = page
		.getByRole('group', { name: 'Chọn ngày' })
		.getByRole('button', { name: new RegExp(`, ${date} tháng ${month},`) });
	const next = page.getByRole('button', { name: '7 ngày sau' });
	await expect(next).toBeVisible();
	while (!(await day.count())) await next.click();
	await day.click();
	await expect(day).toHaveAttribute('aria-pressed', 'true');
}

async function openRequest(page: Page, name: string) {
	await page
		.getByRole('region', { name: 'Danh sách lịch hẹn' })
		.getByRole('button', { name: new RegExp(name) })
		.click();
	return page.getByRole('dialog', { name });
}

test('a request is agreed, moved and cancelled, with both sides seeing every step', async ({
	browser,
}) => {
	const lan = await openAs(browser, guest('Lan'), '/dat-lich');
	await openDay(lan);
	await lan.getByRole('button', { name: '09:00 đến 09:30' }).click();
	await lan.getByRole('button', { name: '09:30 đến 10:00' }).click();
	await lan.getByRole('button', { name: '10:00 đến 10:30' }).click();
	await expect(lan.getByText('09:00 – 10:30')).toBeVisible();
	await lan.getByRole('button', { name: 'Tiếp tục' }).click();
	await expect(lan.getByRole('heading', { name: 'Kiểm tra yêu cầu' })).toBeFocused();
	await lan.getByRole('radio', { name: /Gặp trực tiếp/ }).check();
	await lan.getByLabel(/Chỗ gặp bạn gợi ý/).fill('Thư viện trường');
	await lan.getByLabel(/Bạn muốn trao đổi điều gì/).fill('Đề tài khóa luận');

	const sent: number[] = [];
	lan.on('response', (response) => {
		if (response.url().endsWith('/api/booking/requests')) sent.push(response.status());
	});
	await lan.getByRole('button', { name: 'Gửi yêu cầu đặt lịch' }).dblclick();
	await expect(lan.getByRole('heading', { name: 'Đã gửi yêu cầu' })).toBeVisible();
	await expect(lan.getByText('Đang chờ tôi xác nhận')).toBeVisible();
	expect(sent).toEqual([201]);

	const studio = await openAs(browser, 'admin', '/admin/lich-hen');
	const detail = await openRequest(studio, 'Khách Lan');
	await expect(detail.getByText('Đề tài khóa luận')).toBeVisible();
	await detail.getByLabel('Địa điểm').fill('Phòng 204, nhà C');
	await detail.getByRole('button', { name: 'Duyệt', exact: true }).click();
	await expect(detail).toBeHidden();

	await lan.reload();
	await expect(lan.getByRole('heading', { name: 'Hẹn gặp bạn!' })).toBeVisible();
	await expect(lan.getByText('Phòng 204, nhà C')).toBeVisible();

	await lan.getByRole('button', { name: 'Đổi giờ' }).click();
	await openDay(lan);
	await lan.getByRole('button', { name: '14:00 đến 14:30' }).click();
	await lan.getByRole('button', { name: 'Xin đổi sang giờ này' }).click();
	await expect(lan.getByText(/Giờ cũ vẫn được giữ/)).toBeVisible();

	await studio.reload();
	const move = await openRequest(studio, 'Khách Lan');
	await expect(move.getByLabel('Địa điểm')).toHaveValue('Phòng 204, nhà C');
	await move.getByLabel('Cách gặp').selectOption('ONLINE');
	await expect(move.getByLabel('Link họp')).toHaveValue('');
	await move.getByLabel('Cách gặp').selectOption('IN_PERSON');
	await expect(move.getByLabel('Địa điểm')).toHaveValue('Phòng 204, nhà C');
	await move.getByLabel('Địa điểm').fill('Phòng 302, nhà A');
	await move.getByRole('button', { name: 'Đồng ý đổi giờ' }).click();
	await expect(move).toBeHidden();

	await lan.goto('/dat-lich/cua-toi');
	await expect(lan.getByText('14:00 – 14:30', { exact: true })).toBeVisible();
	await expect(lan.getByText('Phòng 302, nhà A')).toBeVisible();
	await lan.getByRole('button', { name: 'Hủy lịch hẹn' }).click();
	await lan.getByRole('button', { name: 'Hủy lịch', exact: true }).click();
	await expect(
		lan.getByRole('heading', { name: 'Bạn chưa có lịch hẹn nào sắp tới' }),
	).toBeVisible();
});

test('agreeing to one request tells the others who asked for the same time', async ({
	browser,
}) => {
	const first = await openAs(browser, guest('Minh'), choiceAt(10, 2));
	const second = await openAs(browser, guest('Hà'), choiceAt(10.5, 2));
	for (const page of [first, second]) {
		await page.getByRole('button', { name: 'Gửi yêu cầu đặt lịch' }).click();
		await expect(page.getByRole('heading', { name: 'Đã gửi yêu cầu' })).toBeVisible();
	}

	const studio = await openAs(browser, 'admin', '/admin/lich-hen');
	const detail = await openRequest(studio, 'Khách Minh');
	await expect(detail.getByText(/1 yêu cầu khác trùng giờ này/)).toBeVisible();
	await detail.getByRole('button', { name: 'Duyệt', exact: true }).click();
	await studio.getByTestId('admin-confirm-accept').click();
	await expect(detail).toBeHidden();

	await first.reload();
	await expect(first.getByRole('heading', { name: 'Hẹn gặp bạn!' })).toBeVisible();
	await second.reload();
	await openDay(second);
	await expect(second.getByRole('button', { name: '10:30 đến 11:00' })).toHaveCount(0);
	await expect(second.getByRole('button', { name: '11:00 đến 11:30' })).toBeVisible();
});

test('an answer lost on the way does not lose or repeat the request', async ({ browser }) => {
	const page = await openAs(browser, guest('An'), choiceAt(15.5, 1));
	await page.route('**/api/booking/requests', async (route) => {
		await route.fetch();
		await route.abort();
	});
	await page.getByRole('button', { name: 'Gửi yêu cầu đặt lịch' }).click();
	await expect(page.getByRole('heading', { name: 'Đã gửi yêu cầu' })).toBeVisible();
	await expect(page.getByRole('alert').filter({ hasText: /\S/ })).toHaveCount(0);
});

test('a visitor keeps the chosen time through sign-in, in any time zone', async ({ browser }) => {
	const page = await openAs(browser, null, '/dat-lich', {
		timezoneId: 'America/Los_Angeles',
		viewport: { width: 320, height: 700 },
		userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Zalo iOS/1',
	});
	await openDay(page);
	await page.getByRole('button', { name: '14:30 đến 15:00' }).click();
	const signIn = page.getByRole('link', { name: 'Đăng nhập bằng Google' });
	const back = new URL((await signIn.getAttribute('href'))!, page.url()).searchParams.get('from');
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

	await addStudentSession(page.context(), guest('Bình'));
	await page.goto(back!);
	await expect(page.getByRole('heading', { name: 'Kiểm tra yêu cầu' })).toBeVisible();
	await expect(page.getByText('14:30 – 15:00')).toBeVisible();
	await expect(page).toHaveURL(/\/dat-lich$/);
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

	// The phone's Back goes from the form to the calendar, not off the page.
	await page.getByRole('button', { name: 'Chọn giờ khác' }).click();
	await page.getByRole('button', { name: 'Tiếp tục' }).click();
	await expect(page.getByRole('heading', { name: 'Kiểm tra yêu cầu' })).toBeVisible();
	await page.goBack();
	await expect(page.getByRole('group', { name: 'Chọn ngày' })).toBeVisible();
});

test('free time is drawn, moved and removed on the Studio calendar', async ({ browser }) => {
	const page = await openAs(browser, 'admin', '/admin/lich-hen', {
		viewport: { width: 1440, height: 1000 },
	});
	// Two weeks on is clear of both today and the other tests.
	await page.getByRole('button', { name: 'Tuần sau' }).click();
	await page.getByRole('button', { name: 'Tuần sau' }).click();
	const calendar = page.getByTestId('admin-shell').getByTestId('booking-calendar');
	await expect
		.poll(() => calendar.evaluate((element) => element.parentElement!.scrollTop))
		.toBeGreaterThan(0);
	const box = (await calendar.boundingBox())!;
	const point = (day: number, hour: number) =>
		[box.x + ((day + 0.5) * box.width) / 7, box.y + ((hour + 0.25) * box.height) / 24] as const;
	const drag = async (from: readonly [number, number], to: readonly [number, number]) => {
		await page.mouse.move(...from);
		await page.mouse.down();
		await page.mouse.move(...to, { steps: 4 });
		await page.mouse.up();
	};

	await drag(point(2, 10), point(2, 11));
	const form = page.getByRole('dialog', { name: 'Thêm giờ trống' });
	await expect(form.getByLabel('Từ')).toHaveValue('10:00');
	await expect(form.getByLabel('Đến')).toHaveValue('11:30');
	await form.getByRole('button', { name: 'Mở giờ trống' }).click();
	await expect(calendar.getByRole('button', { name: /10:00 – 11:30, Thứ Tư/ })).toBeVisible();

	await drag(point(2, 10.5), point(3, 13.5));
	const moved = calendar.getByRole('button', { name: /13:00 – 14:30, Thứ Năm/ });
	await expect(moved).toBeVisible();
	await page.reload();
	await page.getByRole('button', { name: 'Tuần sau' }).click();
	await page.getByRole('button', { name: 'Tuần sau' }).click();
	await moved.press('Enter');
	await page.getByRole('button', { name: 'Bỏ khung này' }).click();
	await expect(moved).toHaveCount(0);
});

test('pausing hides the ways in and keeps existing appointments', async ({ browser }) => {
	const studio = await openAs(browser, 'admin', '/admin/lich-hen');
	await studio.getByRole('button', { name: 'Tạm ngừng nhận' }).click();
	await studio.getByTestId('admin-confirm-accept').click();
	await expect(studio.getByText('Đang tạm ngừng', { exact: true })).toBeVisible();

	const visitor = await openAs(browser, guest('Vy'), '/dat-lich');
	await expect(visitor.getByRole('heading', { name: 'Hiện tôi chưa nhận lịch mới' })).toBeVisible();
	const minh = await openAs(browser, guest('Minh'), '/dat-lich');
	await expect(minh.getByRole('heading', { name: 'Hẹn gặp bạn!' })).toBeVisible();

	await studio.getByRole('button', { name: 'Nhận lịch lại' }).click();
	await expect(studio.getByText('Đang nhận lịch')).toBeVisible();
	// Someone new: a browser keeps the earlier answer for a minute.
	const later = await openAs(browser, null, '/ve-toi');
	await later.getByTestId('about-booking').click();
	await expect(later.getByRole('group', { name: 'Chọn ngày' })).toBeVisible();
});

test('only the owner reaches the Studio page and its data', async ({ browser }) => {
	const page = await openAs(browser, guest('Lan'), '/admin/lich-hen');
	await expect(page.getByTestId('booking-calendar')).toHaveCount(0);
	expect((await page.request.get('/api/admin/booking')).status()).toBe(403);
	const visitor = await openAs(browser, null, '/dat-lich/cua-toi');
	await expect(visitor).toHaveURL(/\/dang-nhap\?/);
});

test('a phone guest can switch durations and book a complete hour in one tap', async ({
	browser,
}) => {
	const page = await openAs(browser, guest('Hoa'), '/dat-lich', {
		viewport: { width: 375, height: 812 },
	});
	await openDay(page);
	await page.getByRole('button', { name: '60 phút', exact: true }).click();
	await expect(page.getByRole('button', { name: '11:30 đến 12:30' })).toHaveCount(0);
	await page.getByRole('button', { name: '14:00 đến 15:00' }).click();
	await expect(page.getByText('14:00 – 15:00')).toBeVisible();
	await page.getByRole('button', { name: 'Tiếp tục' }).click();
	await expect(page.getByRole('heading', { name: 'Kiểm tra yêu cầu' })).toBeVisible();
	await page.goBack();
	await expect(page.getByRole('button', { name: '60 phút', exact: true })).toHaveAttribute(
		'aria-pressed',
		'true',
	);
	await expect(page.getByRole('button', { name: '14:00 đến 15:00' })).toHaveAttribute(
		'aria-pressed',
		'true',
	);
});

test('an owner can turn free time into a busy draft and preview its weekly repeats', async ({
	browser,
}) => {
	const page = await openAs(browser, 'admin', '/admin/lich-hen', {
		viewport: { width: 390, height: 844 },
	});
	await page.getByRole('button', { name: 'Thêm giờ trống' }).click();
	const form = page.getByRole('dialog');
	await form.getByRole('button', { name: 'Giờ bận', exact: true }).click();
	await form.getByLabel('Ngày', { exact: true }).fill(DATE);
	await form.getByLabel('Từ', { exact: true }).selectOption('09:00');
	await form.getByLabel('Đến', { exact: true }).selectOption('10:00');
	await form.getByLabel('Lặp lại').selectOption('3');
	await expect(form.getByText(/3 lần, mỗi tuần một lần/)).toBeVisible();
	await expect(form.getByRole('button', { name: 'Chặn giờ này' })).toBeEnabled();
	expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});
