/**
 * User Management Service
 * Provides paginated user list + per-user activity aggregation for admin UI.
 *
 * NOTE: Users created by MongoDBAdapter may not have createdAt/updatedAt fields.
 * We fall back to the ObjectId's embedded timestamp when those fields are absent.
 */

import mongoose from 'mongoose';
import dbConnect from '@/lib/dbConnect';
import User from '@/models/User';
import LoginStreak from '@/models/LoginStreak';
import { AppError } from '@/lib/appError';
import { prisma } from '@/lib/prisma';
import { normalizeUserRole, USER_ROLES, type UserRole } from '@/types/user';
// Note: LoginStreak is retained for lastLoginDate in UserDetail and streak data in UserListItem.

// ─── Helpers ──────────────────────────────────────────────────────────────────

/**
 * Safely convert a value to ISO string.
 * Falls back to the ObjectId's embedded timestamp if the date is missing.
 * Returns null if neither is valid.
 */
function toISO(value: unknown, fallbackOid?: mongoose.Types.ObjectId): string | null {
	if (value) {
		const d = new Date(value as Date);
		if (!isNaN(d.getTime())) return d.toISOString();
	}
	if (fallbackOid) {
		try {
			return fallbackOid.getTimestamp().toISOString();
		} catch {
			// ignore
		}
	}
	return null;
}

// ─── DTOs ─────────────────────────────────────────────────────────────────────

export interface UserListItem {
	id: string;
	name: string;
	email: string;
	role: UserRole;
	image?: string;
	createdAt: string | null;
	currentStreak: number;
	longestStreak: number;
	lastActive: string | null;
	/** Classes this account is in charge of; only lecturers have any. */
	teachingClasses: AssignedClass[];
}

export interface AssignedClass {
	id: string;
	label: string;
	archived: boolean;
}

export interface UserListResult {
	users: UserListItem[];
	total: number;
	page: number;
	pageSize: number;
	totalPages: number;
}

export interface EnrollmentSummary {
	id: string;
	courseId: string;
	courseTitle: string;
	courseSlug: string;
	status: string;
	enrolledAt: string;
	completedLessons: number;
	totalLessons: number;
}

export interface UserDetail {
	id: string;
	name: string;
	email: string;
	role: UserRole;
	image?: string;
	createdAt: string | null;
	updatedAt: string | null;
	lastLoginDate: string | null;
	enrollments: EnrollmentSummary[];
}

// ─── User List ────────────────────────────────────────────────────────────────

export async function getAdminUserList({
	page: requestedPage = 1,
	pageSize = 20,
	search = '',
	role,
	sortBy = 'createdAt',
	sortDir = 'desc',
}: {
	page?: number;
	pageSize?: number;
	search?: string;
	role?: UserRole | 'all';
	sortBy?: 'createdAt' | 'name' | 'email';
	sortDir?: 'asc' | 'desc';
}): Promise<UserListResult> {
	await dbConnect();

	const filter: Record<string, unknown> = {};
	if (search.trim()) {
		// Typed text, not a pattern: "(" or "a+b@..." must match as written.
		const re = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
		filter.$or = [{ name: re }, { email: re }];
	}
	// Accounts with no role or a retired one are listed as students, so that filter finds them too.
	if (role === 'student') filter.role = { $nin: USER_ROLES.filter((item) => item !== 'student') };
	else if (role && role !== 'all') filter.role = role;

	const sortField = sortBy === 'name' ? 'name' : sortBy === 'email' ? 'email' : 'createdAt';
	const sortOrder = sortDir === 'asc' ? 1 : -1;
	const page = Number.isInteger(requestedPage) ? Math.max(1, requestedPage) : 1;
	const skip = (page - 1) * pageSize;

	const [rawUsers, total] = await Promise.all([
		User.find(filter)
			.sort({ [sortField]: sortOrder })
			.skip(skip)
			.limit(pageSize)
			.lean(),
		User.countDocuments(filter),
	]);

	if (rawUsers.length === 0) {
		return { users: [], total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
	}

	const userIds = rawUsers.map((u) => u._id as mongoose.Types.ObjectId);

	const streaks = await LoginStreak.find({ userId: { $in: userIds } })
		.select('userId currentStreak longestStreak lastLoginDate updatedAt')
		.lean();
	const classesByTeacher = await listAssignedClasses(userIds.map(String));
	const streakMap = new Map(streaks.map((s) => [s.userId.toString(), s]));

	const users: UserListItem[] = rawUsers.map((u) => {
		const uid = (u._id as mongoose.Types.ObjectId).toString();
		const oid = u._id as mongoose.Types.ObjectId;
		const streak = streakMap.get(uid);
		const lastActive = streak?.updatedAt ? toISO(streak.updatedAt) : toISO(u.updatedAt, oid);
		const rawRole = u.role as string;
		return {
			id: uid,
			name: u.name,
			email: u.email,
			role: normalizeUserRole(rawRole),
			image: u.image,
			createdAt: toISO(u.createdAt, oid),
			currentStreak: streak?.currentStreak ?? 0,
			longestStreak: streak?.longestStreak ?? 0,
			lastActive,
			teachingClasses: classesByTeacher.get(uid) ?? [],
		};
	});

	return { users, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
}

async function listAssignedClasses(userIds: string[]): Promise<Map<string, AssignedClass[]>> {
	const rows = await prisma.teachingClass.findMany({
		where: { teacherUserId: { in: userIds } },
		select: {
			id: true,
			teacherUserId: true,
			courseCode: true,
			classCode: true,
			groupNo: true,
			status: true,
		},
		orderBy: [{ status: 'asc' }, { courseCode: 'asc' }, { classCode: 'asc' }],
	});
	const byTeacher = new Map<string, AssignedClass[]>();
	for (const row of rows) {
		const list = byTeacher.get(row.teacherUserId!) ?? [];
		list.push({
			id: row.id,
			label: `${row.courseCode} · ${row.classCode || row.groupNo}`,
			archived: row.status === 'ARCHIVED',
		});
		byTeacher.set(row.teacherUserId!, list);
	}
	return byTeacher;
}

// ─── User Detail ──────────────────────────────────────────────────────────────

export async function getAdminUserDetail(userId: string): Promise<UserDetail | null> {
	await dbConnect();

	let oid: mongoose.Types.ObjectId;
	try {
		oid = new mongoose.Types.ObjectId(userId);
	} catch {
		return null;
	}

	const user = await User.findById(oid).lean();
	if (!user) return null;

	const streak = await LoginStreak.findOne({ userId: oid }).select('lastLoginDate').lean();

	// Fetch enrollments with course info and lesson counts.
	const enrollmentRows = await prisma.enrollment.findMany({
		where: { userId },
		include: {
			course: {
				select: {
					id: true,
					title: true,
					slug: true,
					modules: {
						select: {
							lessons: { select: { id: true } },
						},
					},
				},
			},
		},
		orderBy: { enrolledAt: 'desc' },
	});

	// Count completed lessons per course for this user in one query.
	const courseIds = enrollmentRows.map((e) => e.courseId);
	const progressRows =
		courseIds.length > 0
			? await prisma.lessonProgress.findMany({
					where: {
						userId,
						lesson: { module: { courseId: { in: courseIds } } },
					},
					select: {
						lessonId: true,
						lesson: { select: { module: { select: { courseId: true } } } },
					},
				})
			: [];

	// Build a map: courseId → completed lesson count.
	const completedByCourse = new Map<string, number>();
	for (const row of progressRows) {
		const cid = row.lesson.module.courseId;
		completedByCourse.set(cid, (completedByCourse.get(cid) ?? 0) + 1);
	}

	const enrollments: EnrollmentSummary[] = enrollmentRows.map((e) => {
		const totalLessons = e.course.modules.reduce((sum, m) => sum + m.lessons.length, 0);
		return {
			id: e.id,
			courseId: e.courseId,
			courseTitle: e.course.title,
			courseSlug: e.course.slug,
			status: e.status,
			enrolledAt: e.enrolledAt.toISOString(),
			completedLessons: completedByCourse.get(e.courseId) ?? 0,
			totalLessons,
		};
	});

	const rawRole = user.role as string;
	return {
		id: userId,
		name: user.name,
		email: user.email,
		role: normalizeUserRole(rawRole),
		image: user.image,
		createdAt: toISO(user.createdAt, oid),
		updatedAt: toISO(user.updatedAt, oid),
		lastLoginDate: streak?.lastLoginDate ? toISO(streak.lastLoginDate) : null,
		enrollments,
	};
}

// ─── Change Role ──────────────────────────────────────────────────────────────

/**
 * An account that stops being a lecturer also hands its classes back to the admin. Teaching
 * access goes through the class, so this closes it at once, even for a session whose token
 * still says `lecturer` (see `roleFreshness.ts`).
 */
export async function setUserRole(userId: string, role: UserRole): Promise<boolean> {
	if (!mongoose.isValidObjectId(userId)) return false;
	await dbConnect();
	const result = await User.updateOne(
		{ _id: new mongoose.Types.ObjectId(userId) },
		{ $set: { role } },
	);
	if (result.matchedCount === 0) return false;
	if (role !== 'lecturer') {
		await prisma.teachingClass.updateMany({
			where: { teacherUserId: userId },
			data: { teacherUserId: null },
		});
	}
	return true;
}

// ─── Lecturers ────────────────────────────────────────────────────────────────

export interface LecturerOption {
	id: string;
	name: string;
	email: string;
}

/** Accounts an admin can put in charge of a class. */
export async function listLecturers(): Promise<LecturerOption[]> {
	await dbConnect();
	const rows = await User.find({ role: 'lecturer' }).select('name email').sort({ name: 1 }).lean();
	return rows.map((row) => ({ id: String(row._id), name: row.name, email: row.email }));
}

/** Names by account id, to show who runs each class. */
export async function getLecturerNames(): Promise<Record<string, string>> {
	return Object.fromEntries((await listLecturers()).map((row) => [row.id, row.name]));
}

export async function isLecturer(userId: string): Promise<boolean> {
	if (!mongoose.isValidObjectId(userId)) return false;
	await dbConnect();
	return Boolean(await User.exists({ _id: userId, role: 'lecturer' }));
}

/** Rejects putting a class in the hands of an account without the lecturer role. */
export async function assertLecturerAccount(userId: string | null | undefined): Promise<void> {
	if (userId && !(await isLecturer(userId))) {
		throw new AppError('Tài khoản này chưa có quyền giáo viên', 422, 'VALIDATION', {
			teacherUserId: 'Tài khoản này chưa có quyền giáo viên',
		});
	}
}
