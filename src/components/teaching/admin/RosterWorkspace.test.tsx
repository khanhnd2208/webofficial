import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { TeachingRosterStudent, TeachingTutorialRecord } from '@/features/teaching/types';

import { TeachingAccessProvider } from '@/components/teaching/TeachingAccess';
import { teachingApi } from './api';
import { RosterWorkspace } from './RosterWorkspace';

const routerRefresh = vi.fn();
vi.mock('next/navigation', () => ({
	useRouter: () => ({ refresh: routerRefresh }),
}));
vi.mock('./api', () => ({ teachingApi: vi.fn() }));

const tutorials: TeachingTutorialRecord[] = [
	{
		id: 't1',
		classId: 'c1',
		code: 'T01',
		name: 'Tutorial 1',
		room: '',
		scheduleNote: '',
		displayOrder: 0,
		studentCount: 1,
	},
];

const student: TeachingRosterStudent = {
	enrollmentId: 'e1',
	studentId: 's1',
	orderNo: 1,
	tutorialClassId: 't1',
	enrolledFromWeek: 1,
	status: 'ACTIVE',
	giftCount: 0,
	studentCode: '2406090045',
	familyName: 'Nguyễn Văn',
	givenName: 'An',
	homeClassCode: '2D-24',
	majorName: 'Quản trị Kinh doanh',
	dateOfBirth: '2006-05-29',
	email: null,
	note: '',
	learningExperience: null,
};

describe('RosterWorkspace', () => {
	beforeEach(() => {
		vi.mocked(teachingApi).mockReset();
		routerRefresh.mockReset();
	});

	it('opens the edit sheet without turning table cells into duplicate inline inputs', () => {
		render(<RosterWorkspace classId="c1" tutorials={tutorials} students={[student]} />);
		fireEvent.click(screen.getAllByRole('button', { name: 'Sửa' })[0]!);

		expect(screen.getByRole('dialog', { name: 'Sửa thông tin · 2406090045' })).toBeInTheDocument();
		expect(screen.queryByLabelText('Họ lót 2406090045')).not.toBeInTheDocument();
	});

	it('shows a lecturer the roster with only the learning style editable', () => {
		render(
			<TeachingAccessProvider isAdmin={false}>
				<RosterWorkspace classId="c1" tutorials={tutorials} students={[student]} />
			</TeachingAccessProvider>,
		);
		expect(screen.getAllByLabelText('Phong cách học của 2406090045')[0]).toBeEnabled();
		expect(screen.queryByText('Bổ sung sinh viên')).not.toBeInTheDocument();
		expect(screen.queryByRole('button', { name: 'Sửa' })).not.toBeInTheDocument();
		expect(screen.queryByText('Ngày sinh')).not.toBeInTheDocument();
		expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
	});

	it.each([
		['SUPPORT', 'SUPPORT'],
		['', null],
	])('lets the lecturer change a saved learning style to %s', async (value, sent) => {
		vi.mocked(teachingApi).mockResolvedValueOnce({});
		render(
			<RosterWorkspace
				classId="c1"
				tutorials={tutorials}
				students={[{ ...student, learningExperience: 'CHALLENGE' }]}
			/>,
		);

		fireEvent.change(screen.getAllByLabelText('Phong cách học của 2406090045')[0]!, {
			target: { value },
		});

		await waitFor(() =>
			expect(teachingApi).toHaveBeenCalledWith('/api/admin/teaching/enrollments/e1', {
				method: 'PATCH',
				body: JSON.stringify({ learningExperience: sent }),
			}),
		);
	});

	it('lets the admin bring a withdrawn student back', async () => {
		vi.mocked(teachingApi).mockResolvedValueOnce({});
		render(
			<RosterWorkspace
				classId="c1"
				tutorials={tutorials}
				students={[{ ...student, status: 'WITHDRAWN' }]}
			/>,
		);
		fireEvent.click(screen.getByRole('button', { name: /^Đã rút/ }));
		fireEvent.click(screen.getAllByRole('button', { name: 'Thêm lại' })[0]!);
		const dialog = screen.getByRole('dialog', { name: 'Thêm lại sinh viên' });
		fireEvent.click(within(dialog).getByRole('button', { name: 'Thêm lại' }));

		await waitFor(() =>
			expect(teachingApi).toHaveBeenCalledWith('/api/admin/teaching/enrollments/e1', {
				method: 'PATCH',
				body: JSON.stringify({ status: 'ACTIVE' }),
			}),
		);
	});

	it('requires confirmation before withdrawing a student from class', async () => {
		vi.mocked(teachingApi).mockResolvedValueOnce({});
		render(<RosterWorkspace classId="c1" tutorials={tutorials} students={[student]} />);

		fireEvent.click(screen.getAllByRole('button', { name: 'Xoá khỏi lớp' })[0]!);
		expect(teachingApi).not.toHaveBeenCalled();

		const dialog = screen.getByRole('dialog', { name: 'Xoá sinh viên khỏi lớp' });
		fireEvent.click(within(dialog).getByRole('button', { name: 'Xoá khỏi lớp' }));

		await waitFor(() =>
			expect(teachingApi).toHaveBeenCalledWith('/api/admin/teaching/enrollments/e1', {
				method: 'DELETE',
			}),
		);
	});
});
