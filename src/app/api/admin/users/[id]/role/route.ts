import { NextRequest } from 'next/server';
import { withAdmin, apiSuccess, apiError } from '@/lib/apiUtils';
import { setUserRole } from '@/services/userManagementService';
import { USER_ROLES, type UserRole } from '@/types/user';

export const PATCH = withAdmin(async (req: NextRequest, user, context) => {
	const { id } = await context!.params;
	const body = (await req.json()) as { role?: string };
	const role = body.role as UserRole;

	if (!USER_ROLES.includes(role)) {
		return apiError('Vai trò không hợp lệ', 400);
	}

	// Prevent demoting the last admin (safety check)
	if (user.id === id && role !== 'admin') {
		return apiError('Không thể tự đổi vai trò của chính mình', 400);
	}

	const ok = await setUserRole(id, role);
	if (!ok) return apiError('Không tìm thấy người dùng', 404);
	return apiSuccess({ role });
});
