/** Who is using the teaching workspace. Admins see every class, lecturers only their own. */
export interface TeachingViewer {
	userId: string;
	isAdmin: boolean;
}

export function teachingViewer(user: { id?: string; role?: string }): TeachingViewer | null {
	if (user.role === 'admin') return { userId: user.id ?? '', isAdmin: true };
	if (user.role === 'lecturer' && user.id) return { userId: user.id, isAdmin: false };
	return null;
}

/** The lecturer a query must be limited to; undefined only for an admin. */
export function teacherScope(viewer: TeachingViewer): string | undefined {
	return viewer.isAdmin ? undefined : viewer.userId;
}

/** A lecturer reads an archived class but changes nothing in it. An admin can still correct it. */
export function isReadOnlyClass(viewer: TeachingViewer, status: 'ACTIVE' | 'ARCHIVED'): boolean {
	return !viewer.isAdmin && status === 'ARCHIVED';
}

const PRIVATE_STUDENT_FIELDS = new Set(['dateOfBirth', 'phone', 'email']);

/** Blanks birth dates, phones and emails anywhere in the data. Only admins may see them. */
export function withoutPrivateStudentFields<T>(data: T): T {
	if (Array.isArray(data)) return data.map(withoutPrivateStudentFields) as T;
	if (!data || typeof data !== 'object' || data instanceof Date) return data;
	return Object.fromEntries(
		Object.entries(data).map(([key, value]) => [
			key,
			PRIVATE_STUDENT_FIELDS.has(key) ? null : withoutPrivateStudentFields(value),
		]),
	) as T;
}
