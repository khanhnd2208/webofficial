import { expect, test, type Page } from '@playwright/test';

import { addAdminSession } from './helpers/adminSession';

const CASES = `#LESSON 1 | Managing HR (Ch1)

#CASE 1 | Opening Five New Stores

[INTRO]千军易得，一将难求 — Nghìn quân dễ kiếm, một tướng khó cầu.[/INTRO]

[CONTEXT]
Moon Coffee is a coffee chain in Hanoi with 12 stores.

Within two weeks, 300 students apply.
[/CONTEXT]

[TEACHER_NOTE]Lý thuyết ẩn: Recruitment vs Selection[/TEACHER_NOTE]

[QUESTION a]
Explain why these activities serve two different purposes.
[/QUESTION]

[HINT]
- [ ] Human capital
- [x] Selection
- [x] Recruitment
[/HINT]

[ANSWER a]
The job ads are [T]**recruitment**: seeking applicants.[/T] The test is selection.
[/ANSWER]

[MISTAKE a]
Gộp quảng cáo và phỏng vấn thành một bước.
[/MISTAKE]

#END CASE

#CASE 2 | Three People in One HR Department

[CONTEXT]
Sao Viet has 800 employees.
[/CONTEXT]

[QUESTION a]
Explain the value each person brings.
[/QUESTION]

[ANSWER a]
Lan provides [T]administrative services[/T].
[/ANSWER]

#END CASE`;

async function shot(page: Page, name: string) {
	const dir = process.env.CASE_STUDY_SCREENSHOT_DIR;
	if (dir) await page.screenshot({ path: `${dir}/${name}.png`, fullPage: true });
}

test.describe('Case Study', () => {
	test('lecturer imports and switches on cases; a student solves one', async ({
		page,
		context,
	}) => {
		await addAdminSession(context);
		const suffix = Date.now().toString(36);
		const createdCourse = await page.request.post('/api/admin/teaching/courses', {
			data: {
				courseCode: `CS${suffix}`.slice(0, 10).toUpperCase(),
				courseName: `Case Study E2E ${suffix}`,
			},
		});
		expect(createdCourse.ok()).toBe(true);
		const courseId = ((await createdCourse.json()) as { data: { id: string } }).data.id;
		let deckId: string | undefined;

		try {
			const createdDeck = await page.request.post('/api/admin/active-recall', {
				data: {
					courseId,
					title: `Deck ${suffix}`,
					slug: `case-deck-${suffix}`,
					status: 'DRAFT',
					cards: [{ question: 'What is HRM?', answer: 'Policies and practices.' }],
				},
			});
			expect(createdDeck.ok(), await createdDeck.text()).toBe(true);
			const deck = ((await createdDeck.json()) as { data: { id: string; updatedAt: string } }).data;
			deckId = deck.id;
			const published = await page.request.patch(`/api/admin/active-recall/${deck.id}`, {
				data: { status: 'PUBLISHED', expectedUpdatedAt: deck.updatedAt },
			});
			expect(published.ok(), await published.text()).toBe(true);

			// Lecturer: import, check the preview, save, switch on.
			await page.goto(`/my-space/teaching/courses/${courseId}?tab=recall`);
			await page.getByRole('link', { name: 'Case Study' }).click();
			await expect(page).toHaveURL(new RegExp(`/courses/${courseId}/case-study$`));
			await page.getByLabel('Nội dung case').fill(CASES);
			await page.getByRole('button', { name: 'Kiểm tra' }).click();
			await expect(page.getByText(/Tìm thấy\s*2\s*case/)).toBeVisible();
			await page.getByRole('button', { name: 'Lưu 2 case' }).click();
			await expect(page.getByText('Case 1 · Opening Five New Stores')).toBeVisible();
			await expect(page.getByText('Lý thuyết ẩn: Recruitment vs Selection')).toBeVisible();

			await page.goto(`/active-recall/${courseId}`);
			await expect(page.getByRole('link', { name: /Case Study/ })).toHaveCount(0);

			await page.goto(`/my-space/teaching/courses/${courseId}/case-study`);
			const toggle = page.getByRole('switch', { name: 'Hiện Case Study cho sinh viên' });
			await expect(toggle).toHaveAttribute('aria-checked', 'false');
			await toggle.click();
			await expect(toggle).toHaveAttribute('aria-checked', 'true');
			await shot(page, 'admin');

			// Student: the entry sits under the last lesson.
			await page.goto(`/active-recall/${courseId}`);
			const entry = page.getByRole('link', { name: /Case Study/ });
			await expect(entry).toBeVisible();
			await expect(entry).not.toContainText('2 case');
			await shot(page, 'course-index');
			await entry.click();
			await expect(page.getByRole('heading', { name: 'Giải case' })).toBeVisible();
			await shot(page, 'case-picker');

			// The picker never says how many cases exist.
			await expect(page.getByText(/\d+\s*case/)).toHaveCount(0);
			await expect(page.getByRole('navigation', { name: /Case bạn đã làm/ })).toHaveCount(0);

			// Case 1 (hint quiz) and case 2 (direct answer only), drawn in random order.
			async function solveCase1() {
				await expect(page.getByText('Nghìn quân dễ kiếm')).toBeVisible();
				await expect(page.getByText('300 students apply')).toHaveCount(0);
				await shot(page, 'case-intro');
				await page.getByRole('button', { name: 'Lật xem case' }).click();
				await expect(page.getByText('300 students apply')).toBeVisible();
				await expect(page.getByText('Explain why these activities serve')).toBeVisible();
				await expect(page.getByText('Lý thuyết ẩn')).toHaveCount(0);
				await page.getByRole('button', { name: /Xem gợi ý trả lời/ }).click();
				await page.getByLabel('Selection').check();
				await page.getByLabel('Human capital').check();
				await page.getByRole('button', { name: 'Nộp bài' }).click();
				await expect(page.getByText('Bạn chọn đúng 1/2 khái niệm, chọn sai 1.')).toBeVisible();
				await page.getByRole('button', { name: 'Xem đáp án' }).click();
				await expect(page.getByRole('heading', { name: 'Đáp án mẫu' })).toBeVisible();
				await expect(page.locator('mark', { hasText: 'recruitment' })).toBeVisible();
				await expect(page.getByText('Gộp quảng cáo và phỏng vấn thành một bước.')).toBeVisible();
				await shot(page, 'case-answer');
			}
			async function solveCase2() {
				await page.getByRole('button', { name: 'Lật xem case' }).click();
				await expect(page.getByRole('button', { name: /Xem gợi ý trả lời/ })).toHaveCount(0);
				await page.getByRole('button', { name: /Xem trực tiếp đáp án/ }).click();
				await expect(page.locator('mark', { hasText: 'administrative services' })).toBeVisible();
			}
			const drawn: string[] = [];
			for (let round = 0; round < 2; round += 1) {
				await page.getByRole('button', { name: 'Chọn ngẫu nhiên một case' }).click();
				await expect(page).toHaveURL(/\/case-study\/[^/]+$/);
				const title = page.locator('#case-intro-title');
				await expect(title).toBeVisible();
				const isCase1 = (await title.textContent())?.includes('Opening Five New Stores');
				drawn.push(isCase1 ? '1' : '2');
				if (isCase1) await solveCase1();
				else await solveCase2();
				await page.getByRole('button', { name: 'Hoàn thành' }).click();
				await expect(page.getByRole('heading', { name: 'Giải case' })).toBeVisible();
				const tray = page.getByRole('navigation', { name: /Case bạn đã làm/ });
				await expect(tray.getByRole('link')).toHaveCount(round + 1);
			}
			// Unsolved cases come first, so two draws cover both cases.
			expect(drawn.sort()).toEqual(['1', '2']);
			await expect(page.getByText(/\d+\s*case/)).toHaveCount(0);
			await shot(page, 'case-picker-done');

			// A corner badge reopens a finished case.
			await page.getByRole('link', { name: 'Đọc lại case 1: Opening Five New Stores' }).click();
			await expect(page.getByRole('heading', { name: 'Opening Five New Stores' })).toBeVisible();
		} finally {
			if (deckId) {
				await page.request.delete(`/api/admin/active-recall/${deckId}`);
			}
			await page.request.delete(`/api/admin/teaching/courses/${courseId}`);
		}
	});
});
