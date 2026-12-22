import { expect, test, type Page } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { addAdminSession, addStudentSession } from './helpers/adminSession';

async function assertCleanHeadingHierarchy(page: Page, path: string) {
	const headings = await page.evaluate(() =>
		Array.from(document.querySelectorAll('h1, h2, h3, h4, h5, h6')).map((el) => ({
			tag: el.tagName,
			text: (el.textContent ?? '').trim(),
		})),
	);
	expect(headings.length, `${path} should render headings`).toBeGreaterThan(0);
	const empty = headings.filter((item) => item.text.length === 0);
	expect(empty, `${path} must not contain empty headings`).toEqual([]);
	const firstH1 = headings.findIndex((item) => item.tag === 'H1');
	const firstH2 = headings.findIndex((item) => item.tag === 'H2');
	expect(firstH1, `${path} must have an h1`).toBeGreaterThanOrEqual(0);
	if (firstH2 !== -1) {
		expect(firstH1, `${path} must place h1 before any h2`).toBeLessThan(firstH2);
	}
}

async function assertMinimumTargetSizes(page: Page, path: string) {
	const tooSmall = await page.evaluate(() => {
		const nodes = Array.from(
			document.querySelectorAll<HTMLElement>(
				'header a, header button, nav a, nav button, footer a, footer button, main button, main a:not(p a)',
			),
		);
		const offenders: Array<{ text: string; width: number; height: number }> = [];
		for (const el of nodes) {
			const style = getComputedStyle(el);
			if (
				style.display === 'none' ||
				style.visibility === 'hidden' ||
				style.clip === 'rect(0px, 0px, 0px, 0px)' ||
				style.clipPath === 'inset(50%)'
			) {
				continue;
			}
			const rect = el.getBoundingClientRect();
			if (rect.width === 0 && rect.height === 0) continue;
			if (rect.width < 23.5 || rect.height < 23.5) {
				offenders.push({
					text: (el.textContent || el.getAttribute('aria-label') || el.tagName).trim().slice(0, 40),
					width: Math.round(rect.width),
					height: Math.round(rect.height),
				});
			}
		}
		return offenders;
	});
	expect(tooSmall, `${path} interactive targets must be at least 24x24px`).toEqual([]);
}

for (const width of [375, 1440]) {
	test(`public reading surfaces remain legible at ${width}px`, async ({ page }) => {
		await page.setViewportSize({ width, height: 900 });
		for (const [name, path, heading] of [
			['discovery', '/khoa-hoc', 'Một điều mới bắt đầu từ đây.'],
		]) {
			await page.goto(path);
			await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
			test.skip(
				await page.getByRole('heading', { name: 'Khóa học tự học', exact: true }).isVisible(),
				'The intro line shows only while a course is open',
			);
			await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible();
			const intro = page
				.getByText(
					'Xem chương trình trước, chọn điều bạn muốn học. Bạn chỉ cần đăng nhập khi bắt đầu.',
					{ exact: true },
				)
				.filter({ visible: true });
			await expect(intro).toHaveCSS('font-size', '17px');
			expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
				true,
			);
			if (process.env.UI_UX_SCREENSHOT_DIR) {
				await mkdir(process.env.UI_UX_SCREENSHOT_DIR, { recursive: true });
				await page.screenshot({
					path: join(process.env.UI_UX_SCREENSHOT_DIR, `${name}-${width}.jpg`),
					fullPage: true,
				});
			}
		}
	});

	test(`admin course controls keep their original density at ${width}px`, async ({
		page,
		context,
	}) => {
		await addAdminSession(context);
		await page.setViewportSize({ width, height: 900 });
		await page.goto('/admin/my-class/courses');
		await expect(page.getByRole('columnheader', { name: 'Khóa học', exact: true })).toBeVisible();
		const create = page.getByRole('link', { name: 'Tạo khóa học', exact: true });
		await expect(create).toBeVisible();
		if (process.env.UI_UX_SCREENSHOT_DIR) {
			await mkdir(process.env.UI_UX_SCREENSHOT_DIR, { recursive: true });
			await page.screenshot({
				path: join(process.env.UI_UX_SCREENSHOT_DIR, `admin-courses-${width}.jpg`),
				fullPage: true,
			});
		}
		await expect(create).toHaveCSS('font-size', '14px');
		expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
			true,
		);
	});
}

test.describe('Public accessibility, Dawn/Night unity, and multi-role audit checks', () => {
	test('guest public routes keep clean heading order and WCAG 2.5.8 target sizes', async ({
		page,
	}) => {
		const routes = ['/', '/ve-toi', '/khoa-hoc', '/lop'];
		for (const viewport of [
			{ width: 375, height: 812 },
			{ width: 1440, height: 900 },
		]) {
			await page.setViewportSize(viewport);
			for (const path of routes) {
				await page.goto(path);
				await assertCleanHeadingHierarchy(page, `${path}@${viewport.width}`);
				await assertMinimumTargetSizes(page, `${path}@${viewport.width}`);
			}
		}
	});

	test('student and admin views on Học tập preserve clean headings and target sizes', async ({
		page,
		context,
	}) => {
		await page.setViewportSize({ width: 1280, height: 900 });

		await addStudentSession(context);
		for (const path of ['/khoa-hoc', '/lop']) {
			await page.goto(path);
			await assertCleanHeadingHierarchy(page, `student:${path}`);
			await assertMinimumTargetSizes(page, `student:${path}`);
		}

		await context.clearCookies();
		await addAdminSession(context);
		for (const path of ['/khoa-hoc', '/lop']) {
			await page.goto(path);
			await assertCleanHeadingHierarchy(page, `admin:${path}`);
			await assertMinimumTargetSizes(page, `admin:${path}`);
		}
	});

	test('Dawn and Night atmosphere persists across Về tôi, Khóa học, and Lớp học without overflow', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.goto('/ve-toi?mode=dawn');
		await expect(page.getByTestId('about-page')).toHaveAttribute('data-atmosphere', 'dawn');

		// Portrait lamp toggle meets >= 44x44px hit target
		const portraitBox = await page.getByTestId('about-portrait-light').boundingBox();
		expect(portraitBox).not.toBeNull();
		expect(portraitBox!.width).toBeGreaterThanOrEqual(43.5);
		expect(portraitBox!.height).toBeGreaterThanOrEqual(43.5);

		// Switch to Night on Về tôi and follow the persistent header into Học tập
		await page.getByTestId('about-atmosphere-toggle').click();
		await expect(page.getByTestId('about-page')).toHaveAttribute('data-atmosphere', 'night');

		await page.getByTestId('site-header-nav-learning').click();
		await expect(page).toHaveURL(/\/khoa-hoc$/);
		await expect(page.getByTestId('courses-page')).toHaveAttribute('data-atmosphere', 'night');
		await expect(page.locator('html')).toHaveAttribute('data-cover-atmosphere', 'night');

		await page.getByTestId('learning-tab-classes').click();
		await expect(page).toHaveURL(/\/lop$/);
		await expect(page.getByTestId('classes-page')).toHaveAttribute('data-atmosphere', 'night');

		// Check responsive fit in Night mode across mobile, tablet, and desktop
		for (const width of [320, 375, 768, 1024, 1440]) {
			await page.setViewportSize({ width, height: 900 });
			expect(
				await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
				`/lop night @ ${width}px`,
			).toBe(true);
		}

		// Toggle back to Dawn from the shared colophon
		await page.getByTestId('editorial-atmosphere-toggle').click();
		await expect(page.getByTestId('classes-page')).toHaveAttribute('data-atmosphere', 'dawn');
		await expect(page.locator('html')).toHaveAttribute('data-cover-atmosphere', 'dawn');
	});

	test('keyboard navigation reaches SkipLink, opens Gửi lời nhắn dialog, and restores clean DOM on Escape', async ({
		page,
	}) => {
		await page.setViewportSize({ width: 1280, height: 900 });
		await page.goto('/khoa-hoc');

		// First Tab hits the skip link
		await page.keyboard.press('Tab');
		await expect(page.getByRole('link', { name: 'Chuyển tới nội dung chính' })).toBeFocused();

		// Activate the contact modal via keyboard
		const trigger = page.getByTestId('site-header-contact');
		await trigger.focus();
		await expect(trigger).toBeFocused();
		await page.keyboard.press('Enter');

		const dialog = page.getByRole('dialog', { name: 'Gửi lời nhắn' });
		await expect(dialog).toBeVisible();

		await page.keyboard.press('Escape');
		await expect(dialog).toBeHidden();
		await assertCleanHeadingHierarchy(page, '/khoa-hoc after closing dialog');
	});
});
