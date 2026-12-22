import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/apiAuth', () => ({
	getApiUser: vi.fn(),
}));

vi.mock('@/services/vocabSetService', () => ({
	getStore: vi.fn(),
	addToLibrary: vi.fn(),
	AlreadyOwnedError: class AlreadyOwnedError extends Error {},
	getVocabSetById: vi.fn(),
}));

import { GET } from './route';
import { getApiUser } from '@/lib/apiAuth';
import { createApiUser } from '@/test/factories/user';
import { getStore } from '@/services/vocabSetService';

describe('GET /api/vocab-sets/store', () => {
	it('lists the store for an admin', async () => {
		const admin = createApiUser({ role: 'admin' });
		vi.mocked(getApiUser).mockResolvedValue(admin);
		vi.mocked(getStore).mockResolvedValue({
			items: [{ id: 'set-1', alreadyOwned: false } as never],
			total: 1,
			page: 1,
			limit: 20,
			totalPages: 1,
		});

		const response = await GET(new Request('http://localhost/api/vocab-sets/store') as never);
		expect(getStore).toHaveBeenCalledWith(admin.id, 1, 20);
		expect(response.status).toBe(200);
		expect(await response.json()).toMatchObject({
			ok: true,
			data: { items: [{ id: 'set-1', alreadyOwned: false }] },
		});
	});

	it.each([
		['guests', null, 401],
		['students', createApiUser({ role: 'student' }), 403],
	])('stays closed to %s while the module is paused', async (_who, user, status) => {
		vi.mocked(getApiUser).mockResolvedValue(user);
		vi.mocked(getStore).mockClear();

		const response = await GET(new Request('http://localhost/api/vocab-sets/store') as never);
		expect(response.status).toBe(status);
		expect(getStore).not.toHaveBeenCalled();
	});
});
