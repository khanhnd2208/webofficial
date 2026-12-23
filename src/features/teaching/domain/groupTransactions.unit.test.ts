import { beforeEach, describe, expect, it, vi } from 'vitest';

import { groupTransaction } from './groupTransactions';

const { transaction } = vi.hoisted(() => ({ transaction: vi.fn() }));
vi.mock('@/lib/prisma', () => ({ prisma: { $transaction: transaction } }));

const conflict = Object.assign(new Error('write conflict'), { code: 'P2034' });

describe('groupTransaction', () => {
	beforeEach(() => {
		transaction.mockReset();
	});

	it('runs again when another save at the same moment cancelled it', async () => {
		transaction.mockRejectedValueOnce(conflict).mockResolvedValue('saved');
		await expect(groupTransaction(async () => 'saved')).resolves.toBe('saved');
		expect(transaction).toHaveBeenCalledTimes(2);
	});

	it('says the list changed when the conflict does not go away', async () => {
		transaction.mockRejectedValue(conflict);
		await expect(groupTransaction(async () => null)).rejects.toMatchObject({
			code: 'STALE_BOARD',
		});
	});

	it('does not repeat any other error', async () => {
		transaction.mockRejectedValue(new Error('full'));
		await expect(groupTransaction(async () => null)).rejects.toThrow('full');
		expect(transaction).toHaveBeenCalledTimes(1);
	});
});
