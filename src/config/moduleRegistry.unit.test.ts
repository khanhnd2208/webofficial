import { describe, expect, it } from 'vitest';

import {
	getActiveModules,
	getArchivedModules,
	getArchivedModulesByGroup,
	isArchivedAdminPath,
	isMainAdminPath,
	resolveModuleByAdminPath,
} from './moduleRegistry';
import { routes } from './routes';

describe('operating module registry', () => {
	it('keeps Teaching active while its menu entry leads out of Admin', () => {
		expect(getActiveModules().map((module) => module.id)).toEqual([
			'inquiries',
			'users',
			'teaching',
			'learn-courses',
			'learning-analytics',
			'recall-analytics',
		]);
		expect(resolveModuleByAdminPath(routes.admin.inquiries)?.id).toBe('inquiries');
		expect(resolveModuleByAdminPath(`${routes.admin.inquiries}/abc`)?.id).toBe('inquiries');
		expect(resolveModuleByAdminPath(routes.admin.teaching)?.nav).toMatchObject({
			href: routes.mySpaceTeaching,
			leavesAdmin: true,
		});
	});

	it('archives finished events and the placeholders still waiting for a decision', () => {
		expect(getArchivedModules().map((module) => module.id)).toEqual([
			'fmt2026',
			'unreleased-quiz',
			'unreleased-gift',
			'media',
			'settings',
		]);
	});

	it('groups archived modules for the archive hub', () => {
		expect(getArchivedModulesByGroup().map((entry) => entry.group)).toEqual([
			'FMT 2026',
			'UNRELEASED',
			'Media',
			'Settings',
		]);
	});

	it('folds Active Recall admin paths into Teaching', () => {
		expect(resolveModuleByAdminPath(routes.admin.activeRecall)?.id).toBe('teaching');
		expect(resolveModuleByAdminPath(`${routes.admin.activeRecall}/new`)?.status).toBe('active');
	});

	it('keeps main admin chrome for the inbox and Teaching compatibility paths', () => {
		expect(isMainAdminPath(routes.admin.home)).toBe(true);
		expect(isMainAdminPath(routes.admin.unreleasedQuiz)).toBe(false);
		expect(isMainAdminPath(routes.admin.learnAnalytics)).toBe(true);
		expect(isMainAdminPath(routes.admin.recallAnalytics)).toBe(true);
		expect(isMainAdminPath(`${routes.admin.inquiries}/abc`)).toBe(true);
		expect(isMainAdminPath(routes.admin.activeRecall)).toBe(true);
		expect(isArchivedAdminPath(routes.admin.home)).toBe(false);
		expect(isArchivedAdminPath(routes.admin.activeRecall)).toBe(false);
	});

	it('routes leftover admin modules through the archive shell', () => {
		expect(isArchivedAdminPath(routes.admin.archive)).toBe(true);
		expect(isArchivedAdminPath(routes.admin.users)).toBe(false);
		expect(isArchivedAdminPath(routes.admin.fmt2026)).toBe(true);
		expect(isArchivedAdminPath('/admin/unknown-legacy')).toBe(true);
	});
});
