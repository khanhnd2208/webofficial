import mongoose from 'mongoose';
import { describe, it, expect, beforeEach } from 'vitest';

import { prisma } from '@/lib/prisma';
import User from '@/models/User';
import { getAdminUserList, setUserRole } from '@/services/userManagementService';

describe('userManagementService', () => {
	const userId = new mongoose.Types.ObjectId();

	beforeEach(async () => {
		await User.deleteMany({});
		await User.create({
			_id: userId,
			name: 'Test User',
			email: 'user@test.com',
			role: 'student',
		});
	});

	it('lists users with pagination', async () => {
		const result = await getAdminUserList({ page: 1, pageSize: 10 });
		expect(result.users.length).toBeGreaterThanOrEqual(1);
		expect(result.total).toBeGreaterThanOrEqual(1);
	});

	it('updates user role', async () => {
		const ok = await setUserRole(String(userId), 'admin');
		expect(ok).toBe(true);
		const updated = await User.findById(userId).lean();
		expect(updated?.role).toBe('admin');
	});

	it('hands a lecturer’s classes back to the admin when the role is taken away', async () => {
		const teacherUserId = String(userId);
		const code = `UM${teacherUserId.slice(-6)}`.toUpperCase();
		const course = await prisma.teachingCourse.create({
			data: { courseCode: code, courseName: 'Roles' },
		});
		const { id } = await prisma.teachingClass.create({
			data: {
				courseId: course.id,
				courseCode: code,
				courseName: 'Roles',
				groupNo: '01',
				classCode: '01',
				term: 'T1',
				teacherUserId,
			},
		});
		const owner = async () =>
			(await prisma.teachingClass.findUniqueOrThrow({ where: { id } })).teacherUserId;
		try {
			await setUserRole(teacherUserId, 'lecturer');
			expect(await owner()).toBe(teacherUserId);
			const { users } = await getAdminUserList({ role: 'lecturer' });
			expect(users[0]?.teachingClasses).toEqual([{ id, label: `${code} · 01`, archived: false }]);

			await setUserRole(teacherUserId, 'student');
			expect(await owner()).toBeNull();
		} finally {
			await prisma.teachingClass.delete({ where: { id } });
			await prisma.teachingCourse.delete({ where: { id: course.id } });
		}
	});

	it('answers false for an account that does not exist', async () => {
		expect(await setUserRole(String(new mongoose.Types.ObjectId()), 'lecturer')).toBe(false);
	});
});
