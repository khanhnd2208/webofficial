import { expect, test } from '@playwright/test';

test.describe('archived public learning surfaces', () => {
	test('returns non-cacheable 404s for Tests, My Class and vocabulary pages', async ({
		request,
	}) => {
		for (const path of [
			'/my-space/tests',
			'/my-space/tests/example/play',
			'/my-space/my-class',
			'/my-space/my-class/example/lesson/unit',
			'/vocabulary',
			'/vocabulary/store',
		]) {
			const response = await request.get(path, { maxRedirects: 0 });
			expect(response.status(), path).toBe(404);
			expect(response.headers()['cache-control'], path).toBe('no-store');
			expect(response.headers()['x-robots-tag'], path).toBe('noindex, nofollow');
		}
	});

	test('returns the standard 404 envelope for direct public APIs', async ({ request }) => {
		for (const path of [
			'/api/myspace-tests',
			'/api/myspace-tests/example/sessions',
			'/api/my-class/courses',
			'/api/my-class/progress',
		]) {
			const response = await request.get(path);
			expect(response.status(), path).toBe(404);
			expect(response.headers()['cache-control'], path).toBe('no-store');
			expect(response.headers()['x-robots-tag'], path).toBe('noindex, nofollow');
			await expect(response.json()).resolves.toMatchObject({
				ok: false,
				code: 'FEATURE_NOT_AVAILABLE',
			});
		}
	});

	test('keeps the posts and vocabulary APIs for admins only', async ({ request }) => {
		for (const path of [
			'/api/posts',
			'/api/posts/tags',
			'/api/posts/categories',
			'/api/posts/search?q=lop',
			'/api/vocab-sets',
			'/api/vocab-sets/store',
			'/api/vocab-sets/sample',
		]) {
			const response = await request.get(path);
			expect(response.status(), path).toBe(401);
			await expect(response.json()).resolves.toMatchObject({ ok: false });
		}
	});

	test('sends the retired My Space hub to the cover, which leads to Học tập', async ({ page }) => {
		await page.goto('/my-space');
		await expect(page).toHaveURL(/^https?:\/\/[^/]+\/$/);
		await expect(page.locator('[data-testid^="cover-door-"]')).toHaveCount(2);
		await expect(page.getByTestId('cover-door-learning')).toHaveAttribute('href', '/khoa-hoc');
	});
});
