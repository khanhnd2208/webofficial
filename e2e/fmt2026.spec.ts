import { expect, test } from '@playwright/test';

import { addAdminSession } from './helpers/adminSession';

const CLOSED = 'Quầy quà FMT 2026 đã khép lại.';

test.describe('FMT 2026 closure', () => {
	test('the booth page says the event is over', async ({ page }) => {
		await page.goto('/fmt2026');
		await expect(page.getByRole('heading', { name: CLOSED })).toBeVisible();
		await expect(page.locator('iframe')).toHaveCount(0);
		await expect(page.getByRole('link', { name: 'Về trang chủ' })).toHaveAttribute('href', '/');
		await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
			'content',
			'noindex, nofollow',
		);
	});

	test('the booth APIs stop accepting requests', async ({ request }) => {
		const responses = [
			await request.get('/api/fmt2026/state'),
			await request.get('/api/fmt2026/setup'),
			await request.post('/api/fmt2026/setup', { data: {} }),
			await request.post('/api/fmt2026/unlock', { data: { pin: '0000' } }),
			await request.post('/api/fmt2026/draw'),
		];
		for (const response of responses) {
			expect(response.status(), response.url()).toBe(410);
			expect(await response.json()).toMatchObject({ ok: false, error: CLOSED });
		}
	});

	test('the prize stock and history stay readable in the archive', async ({ page, context }) => {
		await addAdminSession(context);
		await page.goto('/admin/fmt2026');
		await expect(page.getByTestId('archive-banner')).toBeVisible();
		await expect(page.getByRole('heading', { name: 'Quầy quà FMT 2026', level: 1 })).toBeVisible();
		await expect(page.getByRole('link', { name: 'Mở trang quay' })).toHaveCount(0);
	});
});
