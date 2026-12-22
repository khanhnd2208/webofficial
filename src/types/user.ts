/**
 * `lecturer` runs the classes an admin assigns to them. Old accounts may still store `teacher`,
 * a retired role that reads as `student`, so the new role must not reuse that word.
 */
export const USER_ROLES = ['student', 'lecturer', 'admin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_ROLE_LABEL: Record<UserRole, string> = {
	student: 'Người dùng',
	lecturer: 'Giáo viên',
	admin: 'Admin',
};

/** Anything unknown, including the retired `teacher`, is a student. */
export function normalizeUserRole(value: unknown): UserRole {
	return value === 'admin' || value === 'lecturer' ? value : 'student';
}

export interface UserDTO {
	id: string;
	name: string;
	email: string;
	role: UserRole;
	image?: string;
	createdAt: string;
	updatedAt: string;
}
