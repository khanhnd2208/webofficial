import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

import { TEST_DATABASE_URL } from '@/test/env';

let pool: Pool | null = null;
let prisma: PrismaClient | null = null;

export function getTestPool(): Pool {
	if (!pool) {
		pool = new Pool({ connectionString: TEST_DATABASE_URL });
	}
	return pool;
}

export function getTestPrisma(): PrismaClient {
	if (!prisma) {
		const adapter = new PrismaPg(getTestPool());
		prisma = new PrismaClient({ adapter });
	}
	return prisma;
}

export async function disconnectTestPrisma(): Promise<void> {
	if (prisma) {
		await prisma.$disconnect();
		prisma = null;
	}
	if (pool) {
		await pool.end();
		pool = null;
	}
}
