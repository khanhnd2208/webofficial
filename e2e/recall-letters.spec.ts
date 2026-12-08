import { expect, test, type Page } from '@playwright/test';

import { addAdminSession } from './helpers/adminSession';
import { cleanupTeachingClass } from './helpers/teachingCleanup';

async function shot(page: Page, name: string) {
	const dir = process.env.RECALL_LETTERS_SCREENSHOT_DIR;
	if (!dir) return;
	await page.waitForTimeout(400); // let the letter finish fading in
	await page.screenshot({ path: `${dir}/${name}.png` });
}

test.describe('Recall letters', () => {
	test('lecturer sends letters to a course and a class; learners open them', async ({
		page,
		context,
	}) => {
		await addAdminSession(context);
		const suffix = Date.now().toString(36);
		const createdClass = await page.request.post('/api/admin/teaching/classes', {
			data: {
				courseCode: `LT${suffix}`.slice(0, 10).toUpperCase(),
				courseName: `Letters E2E ${suffix}`,
				groupNo: '07',
				term: `E2E ${suffix}`,
				totalWeeks: 4,
			},
		});
		expect(createdClass.ok(), await createdClass.text()).toBe(true);
		const { id: classId, courseId } = (
			(await createdClass.json()) as { data: { id: string; courseId: string } }
		).data;
		const slug = `letters-${suffix}`;
		let deckId: string | undefined;

		try {
			const createdDeck = await page.request.post('/api/admin/active-recall', {
				data: {
					courseId,
					title: `Bài 1: Letters ${suffix}`,
					slug: `letters-deck-${suffix}`,
					status: 'DRAFT',
					cards: [{ question: 'What is HRM?', answer: 'Policies and practices.' }],
				},
			});
			expect(createdDeck.ok(), await createdDeck.text()).toBe(true);
			const deck = ((await createdDeck.json()) as { data: { id: string; updatedAt: string } }).data;
			deckId = deck.id;
			expect(
				(
					await page.request.patch(`/api/admin/active-recall/${deck.id}`, {
						data: { status: 'PUBLISHED', expectedUpdatedAt: deck.updatedAt },
					})
				).ok(),
			).toBe(true);
			expect(
				(
					await page.request.patch(`/api/admin/teaching/classes/${classId}/public`, {
						data: {
							publicSlug: slug,
							publicTitle: 'Letters class',
							publicSummary: '',
							publicDescription: '',
							publicAnnouncement: '',
							links: [],
						},
					})
				).ok(),
			).toBe(true);
			expect(
				(
					await page.request.patch(`/api/admin/teaching/classes/${classId}/share`, {
						data: { shared: true },
					})
				).ok(),
			).toBe(true);

			// Lecturer writes a letter to the whole course in the studio.
			await page.goto(`/my-space/teaching/courses/${courseId}?tab=recall`);
			await page.getByRole('link', { name: 'Thư', exact: true }).click();
			await expect(page).toHaveURL(new RegExp(`/courses/${courseId}/letters$`));
			await page.getByRole('button', { name: 'Viết thư' }).click();
			await page.getByLabel('Tiêu đề').fill('Trước buổi kiểm tra giữa kỳ');
			await page.locator('.ProseMirror').click();
			await page.keyboard.type('Các bạn nhớ ôn kỹ bài 1 trước thứ Hai nhé.');
			await page.getByLabel('Ký tên').fill('Người chấm điểm hơi gắt,\nThầy Khánh');
			await page.getByLabel('Tái bút').fill('(Viết một mạch)');
			await page.getByLabel('Nhạc nền').fill('https://vimeo.com/1');
			await expect(page.getByText('Cần là link YouTube.')).toBeVisible();
			await page.getByLabel('Nhạc nền').fill('https://youtu.be/qJOD8YlCSHU');
			await shot(page, 'admin-compose');
			await page.locator('form').getByRole('button', { name: 'Gửi thư' }).click();
			await page.getByRole('dialog').getByRole('button', { name: 'Gửi thư' }).click();
			const row = page.getByRole('button', { name: /^Trước buổi kiểm tra giữa kỳ/ });
			await expect(row).toContainText('Đã gửi');
			await expect(row).toContainText('Cả môn');
			await shot(page, 'admin-list');

			// A second letter only for this class, sent through the API.
			const toClass = await page.request.post(`/api/admin/teaching/courses/${courseId}/letters`, {
				data: {
					title: 'Riêng lớp 07',
					bodyHtml: '<p>Lớp mình học bù vào tuần sau.</p>',
					signature: '',
					classIds: [classId],
					status: 'PUBLISHED',
				},
			});
			expect(toClass.ok(), await toClass.text()).toBe(true);

			// Course page: only the course letter, unread until opened.
			await page.goto(`/active-recall/${courseId}`);
			const trigger = page.getByTestId('recall-letters-trigger');
			await expect(trigger).toHaveAccessibleName('Thư từ giảng viên, 1 thư chưa đọc');
			await shot(page, 'course-envelope');
			await trigger.click();
			const letter = page.getByTestId('recall-letter-dialog');
			await expect(
				letter.getByRole('heading', { name: 'Trước buổi kiểm tra giữa kỳ' }),
			).toBeVisible();
			await expect(letter.getByText('Thầy Khánh')).toBeVisible();
			await expect(letter.getByText('(Viết một mạch)')).toBeVisible();
			await expect(letter.getByTestId('recall-letter-music')).toHaveAttribute(
				'src',
				/youtube-nocookie\.com\/embed\/qJOD8YlCSHU/,
			);
			await letter.getByRole('button', { name: 'Tắt nhạc' }).click();
			await expect(letter.getByRole('button', { name: 'Bật nhạc' })).toBeVisible();
			await expect(letter.getByText('Riêng lớp 07')).toHaveCount(0);
			await shot(page, 'course-letter');
			await letter.getByRole('button', { name: 'Đóng thư' }).click();
			await expect(letter).toBeHidden();
			await expect(trigger).toHaveAccessibleName('Thư từ giảng viên, 1 thư');

			// Class Ôn tập tab: both letters, the class one still new.
			await page.goto(`/lop/${slug}?tab=recall`);
			const classTrigger = page.getByTestId('recall-letters-trigger');
			await expect(classTrigger).toHaveAccessibleName('Thư từ giảng viên, 1 thư chưa đọc');
			await shot(page, 'class-envelope');
			await classTrigger.click();
			await expect(letter.getByRole('heading', { name: 'Riêng lớp 07' })).toBeVisible();
			await expect(letter.getByText('Thư gửi lớp')).toBeVisible();
			await shot(page, 'class-letter');
			await letter.getByRole('button', { name: /Cũ hơn/ }).click();
			await expect(
				letter.getByRole('heading', { name: 'Trước buổi kiểm tra giữa kỳ' }),
			).toBeVisible();
			await page.keyboard.press('Escape');
			await expect(letter).toBeHidden();
			await expect(classTrigger).toHaveAccessibleName('Thư từ giảng viên, 2 thư');
		} finally {
			if (deckId) await page.request.delete(`/api/admin/active-recall/${deckId}`);
			await cleanupTeachingClass(page.request, classId);
			await page.request.delete(`/api/admin/teaching/courses/${courseId}`);
		}
	});
});
