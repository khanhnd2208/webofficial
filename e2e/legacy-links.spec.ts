import { expect, test } from '@playwright/test';

import { addAdminSession, addStudentSession } from './helpers/adminSession';
import { cleanupTeachingClass } from './helpers/teachingCleanup';

/**
 * Links already handed to students must keep working after any URL change: the class board
 * (`/lop/<slug>`) and both spellings of a course (`/my-space/courses/<slug>` and `/khoa-hoc/<slug>`).
 */
test.describe('Links shared with students keep working', () => {
	test('both course spellings send a signed-out student to sign in and back to the same section', async ({
		page,
	}) => {
		for (const path of [
			'/my-space/courses/quan-tri-hoc-can-ban?s=bai-1',
			'/khoa-hoc/quan-tri-hoc-can-ban?s=bai-1',
			// A course the guest cannot see (a draft) asks for sign-in too, not 404.
			'/khoa-hoc/no-such-course?s=bai-1',
		]) {
			await page.goto(path);
			await expect(page).toHaveURL(/\/dang-nhap\?/);
			expect(new URL(page.url()).searchParams.get('from')).toBe(path);
		}
	});

	test('a signed-out visitor can open a course home without signing in', async ({ page }) => {
		await page.goto('/khoa-hoc/quan-tri-hoc-can-ban');
		await expect(page).toHaveURL(/\/khoa-hoc\/quan-tri-hoc-can-ban$/);
	});

	test('links to an ended course only say goodbye, without asking to sign in', async ({ page }) => {
		for (const path of [
			'/my-space/courses/itm?s=bai-1',
			'/khoa-hoc/hrm',
			'/khoa-hoc/hrm?s=bai-1',
		]) {
			await page.goto(path);
			await expect(page).toHaveURL(new RegExp(`${path.replace('?', '\\?')}$`));
			await expect(page.getByRole('heading', { name: 'Tạm biệt và hẹn gặp lại' })).toBeVisible();
		}
	});

	test('old board-game links go to fun.toiladuykhanh.com', async ({ request }) => {
		const cases = [
			['/my-space/board-game', 'https://fun.toiladuykhanh.com/'],
			['/my-space/board-game/spy-fall', 'https://fun.toiladuykhanh.com/spy-fall'],
			[
				'/my-space/board-game/ma-soi/room/AB12CD',
				'https://fun.toiladuykhanh.com/ma-soi/room/AB12CD',
			],
			[
				'/my-space/board-game/cheese-thief/room/ZZ99',
				'https://fun.toiladuykhanh.com/cheese-thief/room/ZZ99',
			],
		] as const;
		for (const [path, location] of cases) {
			const response = await request.get(path, { maxRedirects: 0 });
			expect(response.status(), path).toBe(307);
			expect(response.headers().location, path).toBe(location);
		}
	});

	test('the former /lien-he URL redirects permanently to /ve-toi', async ({ request }) => {
		const plain = await request.get('/lien-he', { maxRedirects: 0 });
		expect(plain.status()).toBe(308);
		expect(new URL(plain.headers().location, 'http://x').pathname).toBe('/ve-toi');

		const withQuery = await request.get('/lien-he?type=ai', { maxRedirects: 0 });
		expect(withQuery.status()).toBe(308);
		expect(withQuery.headers().location).toBe('/ve-toi?type=ai');
	});

	test('the retired Chương–Bài course links land on the course catalog', async ({ request }) => {
		for (const path of ['/hoc/khoa-hoc/quan-tri/bai/bai-1', '/tai-khoan/hoc', '/dashboard']) {
			const response = await request.get(path, { maxRedirects: 0 });
			expect(response.status(), path).toBe(308);
			expect(new URL(response.headers().location, 'http://x').pathname, path).toBe('/khoa-hoc');
		}
	});

	test('the old course list sends a signed-out visitor to /khoa-hoc, not the login page', async ({
		request,
	}) => {
		const response = await request.get('/my-space/courses?xem=quan-ly', { maxRedirects: 0 });
		expect(response.status()).toBe(307);
		expect(response.headers().location).toBe('/khoa-hoc?xem=quan-ly');
	});

	test('every course address takes a signed-in learner to /khoa-hoc', async ({ page, context }) => {
		await addStudentSession(context);
		for (const path of ['/my-space/courses', '/khoa-hoc', '/kham-pha-khoa-hoc']) {
			const response = await page.goto(path);
			expect(response?.status()).toBe(200);
			await expect(page).toHaveURL(/\/khoa-hoc$/);
			// The site header's wordmark is the way back to the cover.
			await expect(page.getByTestId('site-header-home').filter({ visible: true })).toHaveAttribute(
				'href',
				'/',
			);
		}
	});

	test('a missing course says so and points to the catalog, under either spelling', async ({
		page,
		context,
	}) => {
		await addStudentSession(context);
		for (const path of ['/my-space/courses/no-such-course', '/khoa-hoc/no-such-course']) {
			const response = await page.goto(path);
			expect(response?.status(), path).toBe(404);
			await expect(page.getByRole('heading', { name: 'Chưa mở được khóa học này' })).toBeVisible();
			await expect(page.getByRole('link', { name: 'Xem các khóa học' })).toHaveAttribute(
				'href',
				'/khoa-hoc',
			);
		}
	});

	test('a class link opens its board, and Admin lists that class with its student page', async ({
		page,
		context,
	}) => {
		await addAdminSession(context);
		const suffix = Date.now().toString(36);
		const slug = `e2e-legacy-${suffix}`;
		const created = await page.request.post('/api/admin/teaching/classes', {
			data: {
				courseCode: `LGC${suffix}`.slice(0, 10),
				courseName: 'Legacy link E2E',
				groupNo: '97',
				term: `E2E ${suffix}`,
				totalWeeks: 4,
			},
		});
		expect(created.ok()).toBe(true);
		const classId = ((await created.json()) as { data: { id: string } }).data.id;

		try {
			const publicPage = await page.request.patch(`/api/admin/teaching/classes/${classId}/public`, {
				data: {
					publicSlug: slug,
					publicTitle: 'Legacy link E2E',
					publicSummary: '',
					publicDescription: '',
					publicAnnouncement: '',
					links: [],
				},
			});
			expect(publicPage.ok()).toBe(true);
			const shared = await page.request.patch(`/api/admin/teaching/classes/${classId}/share`, {
				data: { shared: true },
			});
			expect(shared.ok()).toBe(true);

			await context.clearCookies();
			const board = await page.goto(`/lop/${slug}`);
			expect(board?.status()).toBe(200);
			// The site header's wordmark leads back to the cover; the trail leads to the class list.
			await expect(page.getByTestId('site-header-home').filter({ visible: true })).toHaveAttribute(
				'href',
				'/',
			);
			await expect(page.getByRole('link', { name: 'Lớp học', exact: true })).toHaveAttribute(
				'href',
				'/lop',
			);

			// An old Mục lục bookmark lands on the cover. The class shortcut lives on Admin.
			await page.goto('/muc-luc#my-space');
			await expect(page.getByTestId('cover-door-learning')).toBeVisible();
			await expect(page.getByTestId('recent-classes')).toBeHidden();
			await addAdminSession(context);
			await page.goto('/admin');
			const classes = page.getByRole('region', { name: 'Lớp đang dạy' });
			await expect(
				classes.getByRole('link', { name: /Trang lớp của Legacy link E2E/ }),
			).toHaveAttribute('href', `/lop/${slug}`);
			await expect(classes.getByRole('link', { name: /^Legacy link E2E/ })).toHaveAttribute(
				'href',
				`/my-space/teaching/${classId}`,
			);
		} finally {
			await addAdminSession(context);
			await cleanupTeachingClass(page.request, classId);
		}
	});

	test('a missing class explains itself instead of a bare 404', async ({ page }) => {
		const response = await page.goto('/lop/no-such-class-ever');
		expect(response?.status()).toBe(404);
		await expect(page.getByRole('heading', { name: 'Chưa mở được trang lớp này' })).toBeVisible();
		await expect(page.getByRole('link', { name: 'Về trang chủ' })).toBeVisible();
	});
});
