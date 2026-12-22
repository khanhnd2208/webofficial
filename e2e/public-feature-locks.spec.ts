import { expect, test } from '@playwright/test';

test.describe('removed learning surfaces', () => {
	test('answers 404 on every page and API of a removed module', async ({ request }) => {
		for (const path of [
			'/my-space/tests',
			'/my-space/tests/example/play',
			'/my-space/my-class',
			'/my-space/my-class/example/lesson/unit',
			'/vocabulary',
			'/vocabulary/store',
			'/ghi-chep',
			'/messages',
			'/m/example',
			'/api/myspace-tests',
			'/api/my-class/courses',
			'/api/posts',
			'/api/vocab-sets/store',
			'/api/admin/my-class/courses',
		]) {
			const response = await request.get(path, { maxRedirects: 0 });
			expect(response.status(), path).toBe(404);
		}
	});

	test('sends the retired My Space hub to the cover, which leads to Học tập', async ({ page }) => {
		await page.goto('/my-space');
		await expect(page).toHaveURL(/^https?:\/\/[^/]+\/$/);
		await expect(page.locator('[data-testid^="cover-door-"]')).toHaveCount(2);
		await expect(page.getByTestId('cover-door-learning')).toHaveAttribute('href', '/khoa-hoc');
	});
});
