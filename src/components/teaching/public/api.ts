import { adminFetch, AdminApiError } from '@/lib/admin/client';

export { AdminApiError };

/**
 * Calls from the public class page. Students are not signed in to an account there, so a 401
 * (wrong birth-date password, expired class session) comes back as an error to show in place.
 */
export function publicTeachingApi<T>(url: string, init?: RequestInit): Promise<T> {
	return adminFetch<T>(url, init, { loginOn401: false });
}
