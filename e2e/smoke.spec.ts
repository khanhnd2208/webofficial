import { test, expect } from '@playwright/test';

import { addAdminSession } from './helpers/adminSession';

test.describe('Public pages smoke', () => {
	test('homepage is an intro cover with the two doors', async ({ page }) => {
		await page.goto('/');
		await expect(page).toHaveTitle(/Duy Khánh — Trở thành/i);
		await expect(page.getByTestId('intro-home')).toBeVisible();
		await expect(page.getByRole('heading', { level: 1, name: /Trở thành/i })).toBeVisible();
		await expect(page.getByText('[động từ]').locator('visible=true')).toBeVisible();
		await expect(page.getByText(/Chưa xong/i).locator('visible=true')).toBeVisible();
		await expect(page.getByTestId('cover-door-about')).toHaveAttribute('href', '/ve-toi');
		await expect(page.getByTestId('cover-door-learning')).toHaveAttribute('href', '/khoa-hoc');
		// The cover also wears the floating header, with direct Về tôi and Học tập links.
		await expect(page.getByTestId('site-header')).toBeVisible();
		await expect(page.getByTestId('site-header-nav-about')).toHaveAttribute('href', '/ve-toi');
		await expect(page.getByTestId('site-header-nav-learning')).toHaveAttribute('href', '/khoa-hoc');
		await expect(page.getByTestId('site-header-contact')).toBeVisible();
		await expect(page.getByText('Trang lớp của bạn và các khóa học tự học').first()).toBeVisible();
		await expect(page.getByText('Giảng viên Quản trị').locator('visible=true')).toBeVisible();
		await expect(page.getByTestId('gate-home')).toHaveCount(0);
		await expect(page.locator('header nav[aria-label="Chính"]')).toHaveCount(0);
		await expect(page.getByTestId('site-auth-chip').filter({ visible: true })).toBeVisible();
		await expect(page.getByTestId('site-auth-chip').filter({ visible: true })).toHaveJSProperty(
			'tagName',
			'BUTTON',
		);
		await expect(
			page.getByRole('heading', { name: /Tôi làm giáo dục để tiếp tục học/i }),
		).toHaveCount(0);
		await expect(page.getByText('Learn Chinese', { exact: true })).toHaveCount(0);
		await expect(page.getByText('PODCAST', { exact: true })).toHaveCount(0);
	});

	test('the old contents page redirects to the cover', async ({ page }) => {
		await page.goto('/muc-luc');
		await expect(page).toHaveURL(/^https?:\/\/[^/]+\/$/);
		await expect(page.getByTestId('intro-home')).toBeVisible();
	});

	test('the cover doors open without JavaScript', async ({ browser }) => {
		const context = await browser.newContext({ javaScriptEnabled: false });
		const page = await context.newPage();
		await page.goto('/');

		await expect(page.getByRole('heading', { level: 1, name: /Trở thành/i })).toBeVisible();
		// Every door is a plain link, so it still opens with JavaScript off.
		await page.getByTestId('cover-door-learning').click();
		await expect(page).toHaveURL(/\/khoa-hoc$/);
		await context.close();
	});

	test('the cover stays without horizontal overflow at critical widths', async ({ page }) => {
		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.goto('/');
		for (const width of [320, 390, 768, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			await expect(page.getByTestId('intro-home')).toBeVisible();
			await expect(page.getByTestId('cover-door-learning')).toBeVisible();
			const hasOverflow = await page.evaluate(
				() => document.documentElement.scrollWidth > document.documentElement.clientWidth,
			);
			expect(hasOverflow).toBe(false);
		}
	});

	test('a signed-in admin header leaves the wordmark and primary links clear on a 320px phone', async ({
		page,
		context,
	}) => {
		await addAdminSession(context);
		await page.setViewportSize({ width: 320, height: 700 });
		await page.goto('/ve-toi');
		await expect(page.getByTestId('site-auth-chip')).toHaveAttribute('data-auth-state', 'admin');
		const home = await page.getByTestId('site-header-home').boundingBox();
		const about = await page.getByTestId('site-header-nav-about').boundingBox();
		const learning = await page.getByTestId('site-header-nav-learning').boundingBox();
		const chip = await page.getByTestId('site-auth-chip').boundingBox();
		expect(home && about && learning && chip).toBeTruthy();
		expect(home!.x + home!.width).toBeLessThanOrEqual(about!.x);
		expect(about!.x + about!.width).toBeLessThanOrEqual(learning!.x);
		expect(learning!.x + learning!.width).toBeLessThanOrEqual(chip!.x);
		expect(chip!.x + chip!.width).toBeLessThanOrEqual(320);
	});

	test('the old introduction lands on Về tôi, with every channel', async ({ page }) => {
		await page.goto('/gioi-thieu');
		await expect(page).toHaveURL(/\/ve-toi$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Về tôi' })).toBeVisible();
		await expect(page.getByTestId('contact-email')).toHaveAttribute(
			'href',
			'mailto:khanhnd2208@gmail.com',
		);
		await expect(page.getByTestId('contact-linkedin')).toHaveAttribute(
			'href',
			'https://www.linkedin.com/in/khanhnguyenduy/',
		);
		await expect(page.getByTestId('contact-instagram')).toHaveAttribute(
			'href',
			'https://www.instagram.com/toiladuykhanh/',
		);
	});

	test('retired service URLs redirect to Về tôi', async ({ page }) => {
		for (const path of ['/dong-hanh', '/dong-hanh/mentoring', '/case-study', '/du-an/moonie']) {
			await page.goto(path);
			await expect(page).toHaveURL(/\/ve-toi$/);
		}
	});

	test('lab and public learn hubs redirect home', async ({ page }) => {
		await page.goto('/goc-cua-khanh');
		await expect(page).toHaveURL(/\/ve-toi$/);
		await page.goto('/hoc');
		await expect(page).toHaveURL(/^https?:\/\/[^/]+\/$/);
		await page.goto('/archive');
		await expect(page).toHaveURL(/^https?:\/\/[^/]+\/$/);
	});

	test('Về tôi offers a quiet single message flow', async ({ page }) => {
		await page.goto('/ve-toi');
		await expect(page.getByTestId('site-header-contact')).toHaveCount(0);
		await page.getByTestId('about-message').click();
		await expect(page.getByRole('heading', { level: 2, name: 'Gửi lời nhắn' })).toBeVisible();
		const typeSelect = page.getByLabel('Chủ đề');
		await expect(typeSelect).toBeVisible();
		await expect(typeSelect.locator('option[value="training"]')).toHaveCount(1);
		await expect(typeSelect.locator('option[value="ai"]')).toHaveCount(1);
		await expect(typeSelect.locator('option[value="learning-design"]')).toHaveCount(1);
		await expect(typeSelect.locator('option[value="business"]')).toHaveCount(1);
		await expect(page.getByLabel('Tên')).toBeVisible();
		await expect(page.getByLabel('Email')).toBeVisible();
		await expect(page.getByLabel('Lời nhắn', { exact: true })).toBeVisible();
		await expect(page.getByLabel(/Thời gian dự kiến/)).toHaveCount(0);
	});

	test('privacy policy loads', async ({ page }) => {
		await page.goto('/chinh-sach/bao-mat');
		await expect(page.getByRole('heading', { name: 'Chính sách bảo mật' })).toBeVisible();
	});

	test('retired writing, growth and blog links land on the cover', async ({ page }) => {
		for (const path of ['/bai-viet', '/phat-trien-ban-than', '/blog']) {
			await page.goto(path);
			await expect(page).toHaveURL(/^https?:\/\/[^/]+\/$/);
		}
	});

	test('the course catalog is readable before signing in, under the old address too', async ({
		page,
	}) => {
		for (const path of ['/khoa-hoc', '/kham-pha-khoa-hoc']) {
			await page.goto(path);
			await expect(page).toHaveURL(/\/khoa-hoc$/);
			await expect(page.getByRole('heading', { level: 1, name: 'Học tập' })).toBeVisible();
			await expect(page.getByRole('heading', { name: /Khóa học tự học/ })).toBeVisible();
			await expect(page).not.toHaveURL(/dang-nhap/);
		}
	});

	test('unknown pages identify the error in the browser title', async ({ page }) => {
		await page.goto('/this-page-does-not-exist');
		await expect(page).toHaveTitle(/Không tìm thấy trang/);
		await expect(page.getByTestId('contact-fab')).toHaveCount(0);
	});

	test('login page loads', async ({ page }) => {
		await page.goto('/dang-nhap');
		await expect(page.locator('body')).toContainText(/Google|Đăng nhập/i);
	});

	test('legacy login redirects', async ({ page }) => {
		await page.goto('/login');
		await expect(page).toHaveURL(/\/dang-nhap/);
	});

	test('giang day redirects to services', async ({ page }) => {
		await page.goto('/giang-day');
		await expect(page).toHaveURL(/\/ve-toi/);
	});

	test('personality test is not a public product route', async ({ page }) => {
		const res = await page.goto('/personality-test');
		expect(res?.status()).toBeGreaterThanOrEqual(400);
	});
});

test.describe('Navigation', () => {
	test('the cover doors replace classic header navigation', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 800 });
		await page.goto('/');
		await expect(page.locator('header nav[aria-label="Chính"]')).toHaveCount(0);
		await expect(page.getByRole('button', { name: 'Mở menu' })).toHaveCount(0);
		await expect(page.getByTestId('site-header-contact')).toBeVisible();
		await page.getByTestId('cover-door-about').click();
		await expect(page).toHaveURL(/\/ve-toi$/);
	});

	test('contact rail opens a quick message panel', async ({ page }) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.goto('/khoa-hoc');
		const trigger = page.getByTestId('site-header-contact');
		await expect(trigger).toHaveText('Gửi lời nhắn', { useInnerText: true });
		await trigger.click();
		await expect(page.getByRole('dialog', { name: 'Gửi lời nhắn' })).toBeVisible();
		await expect(page.getByLabel('Tên')).toBeVisible();
		await expect(page.getByLabel('Email')).toBeVisible();
		await expect(page.getByRole('textbox', { name: 'Lời nhắn' })).toBeVisible();
		await expect(page).toHaveURL(/\/khoa-hoc$/);
	});

	test('mobile header provides one-tap Về tôi and Học tập links without an extra contact chip', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto('/');
		await expect(page.getByTestId('site-header-nav-about')).toBeVisible();
		await expect(page.getByTestId('site-header-nav-learning')).toBeVisible();
		await expect(page.getByTestId('site-header-contact')).toBeHidden();
		await expect(page.getByTestId('contact-fab')).toHaveCount(0);
		await page.getByTestId('site-header-nav-learning').click();
		await expect(page).toHaveURL(/\/khoa-hoc$/);
		await page.getByTestId('site-header-nav-about').click();
		await expect(page).toHaveURL(/\/ve-toi$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Về tôi' })).toBeVisible();
		await expect(page.getByTestId('site-header-contact')).toHaveCount(0);
	});

	test('the wordmark returns to the cover', async ({ page }) => {
		await page.goto('/ve-toi');
		await page.getByTestId('site-header-home').click();
		await expect(page).toHaveURL(/^https?:\/\/[^/]+\/$/);
		await expect(page.getByTestId('intro-home')).toBeVisible();
	});
});

test.describe('Missing pages', () => {
	test('a 404 at any address is a page of the notebook with the site header', async ({ page }) => {
		const errors: string[] = [];
		page.on('pageerror', (error) => errors.push(error.message));
		// The root layout leaves its header out of the last three; the page brings its own.
		for (const path of ['/khong-co-trang', '/active-recall', '/lop/khong-co', '/lop/a/b/c']) {
			const response = await page.goto(path);
			expect(response?.status(), path).toBe(404);
			await expect(page.locator('.book-sheet h1'), path).toBeVisible();
			await expect(page.getByTestId('site-header'), path).toHaveCount(1);
			await expect(page.getByTestId('site-header-nav-learning'), path).toBeVisible();
			await expect(page.getByRole('link', { name: 'Về trang chủ' }), path).toBeVisible();
		}
		expect(errors).toEqual([]);
	});
});

test.describe('API health', () => {
	test('liveness and readiness expose safe health envelopes with request ids', async ({
		request,
	}) => {
		for (const path of ['/api/health/live', '/api/health/ready']) {
			const res = await request.get(path);
			expect(res.ok()).toBeTruthy();
			expect(res.headers()['x-request-id']).toMatch(/^[A-Za-z0-9._:-]{1,128}$/);
			const json = await res.json();
			expect(json).toMatchObject({
				ok: true,
				data: { status: expect.stringMatching(/^(live|ready)$/) },
			});
		}
	});
});
