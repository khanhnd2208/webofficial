import { expect, test } from '@playwright/test';

import { addAdminSession, addStudentSession } from './helpers/adminSession';
import { cleanupTeachingClass } from './helpers/teachingCleanup';

/**
 * Học tập at /khoa-hoc: a spread of the notebook, with a learner's own courses when signed in.
 * The full lists behind it are Khóa học (/khoa-hoc?xem=tat-ca) and Lớp học (/lop).
 */
test.describe('Học tập', () => {
	test('a guest reaches Học tập and Về tôi without leaving the notebook', async ({ page }) => {
		const book = page.getByTestId('intro-home');
		await page.goto('/');
		await expect(book).toHaveAttribute('data-ready', 'true');
		await page.evaluate(() => Object.assign(window, { sameDocument: true }));

		await page.getByTestId('cover-door-learning').click();
		await expect(book).toHaveAttribute('data-chapter', 'learning');
		await expect(page).toHaveURL(/\/khoa-hoc$/);
		await expect(page).toHaveTitle(/^Học tập/);

		await page.getByTestId('site-header-nav-about').click();
		await expect(book).toHaveAttribute('data-chapter', 'about');
		await expect(page).toHaveURL(/\/ve-toi$/);

		await page.goBack();
		await expect(book).toHaveAttribute('data-chapter', 'learning');
		await page.goBack();
		await expect(book).toHaveAttribute('data-chapter', 'cover');
		expect(await page.evaluate(() => 'sameDocument' in window)).toBe(true);
	});

	for (const role of ['guest', 'learner']) {
		test(`a click on the page edge turns Về tôi to Học tập for a ${role}`, async ({
			page,
			context,
		}) => {
			if (role === 'learner') await addStudentSession(context);
			await page.setViewportSize({ width: 1440, height: 900 });
			await page.goto('/ve-toi');
			const book = page.getByTestId('intro-home');
			await expect(book).toHaveAttribute('data-ready', 'true');
			await page.getByTestId('cover-page-edge').click();
			await expect(book).toHaveAttribute('data-chapter', 'learning');
			await expect(page).toHaveURL(/\/khoa-hoc$/);
		});
	}

	test('a guest on /lop lands on the Học tập spread', async ({ page }) => {
		await page.goto('/lop');
		await expect(page).toHaveURL(/\/khoa-hoc$/);
		await expect(page.getByRole('heading', { level: 1, name: 'Học tập' })).toBeVisible();
		await expect(page.getByTestId('classes-empty')).toBeVisible();
		await expect(page.getByTestId('teaching-classes')).toHaveCount(0);
	});

	test('a signed-in learner stays on /khoa-hoc, and the old list address lands there', async ({
		page,
		context,
	}) => {
		await addStudentSession(context);
		await page.goto('/khoa-hoc');
		await expect(page).toHaveURL(/\/khoa-hoc$/);
		await expect(page.getByTestId('intro-home')).toHaveAttribute('data-chapter', 'learning');
		await expect(page.getByRole('heading', { name: /Khóa học của bạn/ })).toBeVisible();
		await expect(page.getByRole('link', { name: /Quản lý khóa học/ })).toHaveCount(0);
		await page.goto('/my-space/courses');
		await expect(page).toHaveURL(/\/khoa-hoc$/);
	});

	test('an admin manages courses in /admin, and the old address leads there', async ({
		page,
		context,
	}) => {
		await addAdminSession(context);
		await page.goto('/my-space/courses?xem=quan-ly');
		await expect(page).toHaveURL(/\/admin\/learn-courses$/);
		await expect(page.getByTestId('admin-shell')).toHaveAttribute('data-variant', 'main');
		await expect(page.getByRole('heading', { level: 1, name: 'Khóa học tự học' })).toBeVisible();
		await expect(page.getByRole('button', { name: 'Tạo khóa học' })).toBeVisible();
		await page.goto('/khoa-hoc');
		await page.getByRole('link', { name: /Quản lý khóa học/ }).click();
		await expect(page).toHaveURL(/\/admin\/learn-courses$/);
	});

	test('a class opened once shows up in Lớp học, and admins see their classes', async ({
		page,
		context,
	}) => {
		await addAdminSession(context);
		const suffix = Date.now().toString(36);
		const slug = `e2e-hub-${suffix}`;
		const created = await page.request.post('/api/admin/teaching/classes', {
			data: {
				courseCode: `HUB${suffix}`.slice(0, 10),
				courseName: 'Learning hub E2E',
				groupNo: '96',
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
					publicTitle: 'Learning hub E2E',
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

			await page.goto('/lop');
			const teaching = page.getByTestId('teaching-classes');
			await expect(teaching.getByRole('link', { name: 'Chấm điểm' }).first()).toBeVisible();
			await expect(
				teaching.locator(`a[href="/lop/${slug}"]`, { hasText: 'Trang sinh viên' }),
			).toHaveCount(1);

			await context.clearCookies();
			await page.goto('/lop');
			await expect(page.getByTestId('classes-empty')).toBeVisible();
			await page.goto(`/lop/${slug}`);
			await page.goto('/lop');
			const recent = page.getByTestId('recent-classes');
			await expect(recent.getByRole('link', { name: /Learning hub E2E/ })).toHaveAttribute(
				'href',
				`/lop/${slug}`,
			);
			await expect(page.getByTestId('classes-empty')).toHaveCount(0);
		} finally {
			await addAdminSession(context);
			await cleanupTeachingClass(page.request, classId);
		}
	});

	test('both tabs fit a 360px phone', async ({ page, context }) => {
		await addStudentSession(context);
		await page.setViewportSize({ width: 360, height: 780 });
		for (const path of ['/khoa-hoc?xem=tat-ca', '/lop']) {
			await page.goto(path);
			await expect(page.getByTestId('learning-hub-header').filter({ visible: true })).toBeVisible();
			expect(
				await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
				path,
			).toBe(true);
		}
	});
});
