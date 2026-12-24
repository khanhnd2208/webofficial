import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import {
	TeachingAccessProvider,
	TeachingReadOnlyProvider,
} from '@/components/teaching/TeachingAccess';
import type { TeachingClassRecallAssignment } from '@/features/teaching/types';

import { AttendanceBoardPanel } from './AttendanceBoardPanel';
import { ClassRecallWorkspace } from './ClassRecallWorkspace';

vi.mock('./api', () => ({ teachingApi: vi.fn() }));

const decks: TeachingClassRecallAssignment[] = ['Bài 1', 'Bài 2'].map((title, displayOrder) => ({
	id: title,
	deckId: title,
	slug: `bai-${displayOrder}`,
	title,
	lessonLabel: '',
	status: 'PUBLISHED',
	cardCount: 5,
	enabled: true,
	displayOrder,
}));

function renderClass(readOnly: boolean) {
	render(
		<TeachingAccessProvider isAdmin={false}>
			<TeachingReadOnlyProvider readOnly={readOnly}>
				<ClassRecallWorkspace classId="c1" courseId="m1" initial={decks} />
				<AttendanceBoardPanel
					initial={
						{
							class: { id: 'c1' },
							attendanceVisible: true,
							scoresVisible: true,
							classRules: 'Đi học đúng giờ',
							publicPath: '/lop/c1',
						} as Parameters<typeof AttendanceBoardPanel>[0]['initial']
					}
				/>
			</TeachingReadOnlyProvider>
		</TeachingAccessProvider>,
	);
}

const CHANGES = [
	'Lưu thay đổi',
	'Bật tất cả',
	'Đưa Bài 1 xuống',
	'Tắt chia sẻ',
	'Ẩn điểm',
	'Lưu nội quy',
];

describe('a class a lecturer may only read', () => {
	it('shows the settings without any control that changes them', () => {
		renderClass(true);
		for (const name of CHANGES) expect(screen.queryByRole('button', { name })).toBeNull();
		for (const box of screen.getAllByRole('checkbox')) expect(box).toBeDisabled();
		expect(screen.getByLabelText('Nội quy lớp')).toHaveAttribute('readonly');
		expect(screen.getByLabelText('Nội quy lớp')).toHaveValue('Đi học đúng giờ');
		expect(screen.getByRole('button', { name: 'Sao chép' })).toBeEnabled();
	});

	it('keeps every control in a class that is running', () => {
		renderClass(false);
		for (const name of CHANGES) expect(screen.getByRole('button', { name })).toBeVisible();
	});
});
