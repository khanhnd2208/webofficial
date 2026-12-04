import { expect, test } from '@playwright/test';

test.describe('Mobile public smoke', () => {
	test('homepage remains usable and exposes the primary heading', async ({ page }) => {
		await page.goto('/');
		await expect(page.getByTestId('intro-home')).toBeVisible();
		await expect(page.getByRole('heading', { level: 1, name: /Trở thành/i })).toBeVisible();
		await expect(page.getByTestId('cover-door-about')).toBeInViewport();
		await expect(page.getByTestId('cover-door-learning')).toBeInViewport();
	});

	test('public surfaces do not overflow horizontally', async ({ page }) => {
		for (const path of ['/', '/ve-toi', '/khoa-hoc']) {
			await page.goto(path);
			expect(
				await page.evaluate(
					() => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
				),
			).toBe(true);
		}
	});
});
