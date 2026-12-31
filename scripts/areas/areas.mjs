/**
 * Single source of truth for the app areas. See docs/areas.md.
 *
 * eslint.config.mjs reads this file for import boundaries.
 * `npm run areas:sync` writes the CI end-to-end filters from it, and
 * `npm run areas:check` (run in CI) fails when they drift, when a listed
 * path no longer exists, or when a file under src/ belongs to no area.
 *
 * Paths are repo-relative. A path without a file extension is a directory and
 * covers everything below it.
 */

/**
 * @typedef {object} Area
 * @property {string} title Name used in docs and lint messages.
 * @property {string[]} features Directories under src/features.
 * @property {string[]} components Directories under src/components.
 * @property {string[]} paths Routes, styles, content, and assets.
 * @property {string[]} e2e Specs that exercise this area. Editing one also selects the area in CI.
 */

/** @type {Record<string, Area>} */
export const AREAS = {
	classroom: {
		title: 'Classroom',
		features: ['teaching', 'active-recall'],
		components: ['teaching', 'teaching/ui', 'active-recall'],
		paths: [
			'src/app/my-space/teaching',
			'src/app/my-space/active-recall',
			'src/app/active-recall',
			'src/app/lop',
			'src/app/progress',
			'src/app/api/teaching',
			'src/app/api/admin/teaching',
			'src/app/api/admin/active-recall',
			'src/app/api/active-recall',
			'src/app/admin/recall-analytics',
			'src/app/admin/tools/active-recall',
			'content/active-recall',
		],
		e2e: [
			'e2e/active-recall-admin.spec.ts',
			'e2e/case-study.spec.ts',
			'e2e/recall-letters.spec.ts',
			'e2e/active-recall.spec.ts',
			'e2e/active-recall-analytics.spec.ts',
			'e2e/admin-workspace.spec.ts',
			'e2e/teaching-admin-workspace.spec.ts',
			'e2e/teaching-surface.spec.ts',
			'e2e/teaching-attendance-board.spec.ts',
			'e2e/teaching-learning-experience-mobile.spec.ts',
			'e2e/teaching-learning-experience-multi-device.spec.ts',
			'e2e/teaching-groups.spec.ts',
			'e2e/teaching-recall-arena.spec.ts',
		],
	},
	portfolio: {
		title: 'Portfolio',
		features: ['learn', 'inquiries', 'booking', 'unreleased-quiz', 'unreleased-gift', 'fmt2026'],
		components: ['learn', 'marketing', 'contact'],
		paths: [
			'src/app/page.tsx',
			'src/app/opengraph-image.tsx',
			'src/app/khoa-hoc',
			'src/app/ve-toi',
			'src/app/dat-lich',
			'src/app/api/booking',
			'src/app/api/admin/booking',
			'src/app/admin/lich-hen',
			'public/brand/booking',
			'src/app/unreleased',
			'src/app/unreleasedgift',
			'src/app/api/unreleased-quiz',
			'src/app/api/unreleased-gift',
			'src/app/api/admin/unreleased-quiz',
			'src/app/api/admin/unreleased-gift',
			'src/app/admin/unreleased-quiz',
			'src/app/admin/unreleased-gift',
			'src/app/fmt2026',
			'src/app/api/fmt2026',
			'src/app/api/admin/fmt2026',
			'src/app/admin/fmt2026',
			'public/fmt2026',
			'src/app/chinh-sach',
			'src/app/my-space/courses',
			'src/app/api/learn',
			'src/app/api/inquiries',
			'src/app/api/admin/inquiries',
			'src/app/api/admin/learn',
			'src/app/admin/inquiries',
			'src/app/admin/learn-analytics',
			'src/app/admin/learn-courses',
			'src/content',
			'src/app/learn.css',
			'src/app/learn-book.css',
			'src/app/book-sheet.css',
			'src/app/personal-book.css',
			'content/learn',
			'content/unreleased-gift',
			'public/learn',
		],
		e2e: [
			'e2e/editorial-premium.spec.ts',
			'e2e/personal-book.spec.ts',
			'e2e/booking.spec.ts',
			'e2e/learn-reader.spec.ts',
			'e2e/learn-studio.spec.ts',
			'e2e/operating-focus.spec.ts',
			'e2e/unreleased-quiz.spec.ts',
			'e2e/fmt2026.spec.ts',
		],
	},
};

/** Every area may import these. A change here runs every end-to-end spec. */
export const SHARED = [
	'src/lib',
	'src/config',
	'src/models',
	'src/services',
	'src/types',
	'src/utils',
	'src/test',
	'src/assets',
	'src/instrumentation.ts',
	'src/proxy.ts',
	'src/proxy.unit.test.ts',
	'src/components/ui',
	// Icons, buttons and fields of the Teaching and Admin workspaces
	'src/components/workspace',
	'src/components/site',
	'src/components/motion',
	'src/components/admin',
	'src/components/forms',
	// App shell, metadata, and account
	'src/app/layout.tsx',
	'src/app/globals.css',
	// Imported by globals.css: the product UI theme for /admin, /lop, and /my-space.
	'src/app/workspace-theme.css',
	'src/app/error.tsx',
	'src/app/global-error.tsx',
	'src/app/not-found.tsx',
	'src/app/robots.ts',
	'src/app/sitemap.ts',
	'src/app/favicon.ico',
	'src/app/icon.png',
	'src/app/apple-icon.png',
	'src/app/dang-nhap',
	'src/app/tai-khoan/page.tsx',
	'src/app/tai-khoan/ProfileForm.tsx',
	'src/app/my-space/error.tsx',
	// Admin shell
	'src/app/admin/layout.tsx',
	'src/app/admin/requireAdmin.tsx',
	'src/app/admin/requireAdmin.test.tsx',
	'src/app/admin/pageGuards.unit.test.ts',
	'src/app/admin/page.tsx',
	'src/app/admin/error.tsx',
	'src/app/admin/loading.tsx',
	'src/app/admin/AdminSidebar.tsx',
	'src/app/admin/archive',
	'src/app/admin/users',
	// Platform APIs
	'src/app/api/auth',
	'src/app/api/health',
	'src/app/api/profile',
	'src/app/api/streak',
	'src/app/api/uploads',
	'src/app/api/admin/users',
	// Tooling
	'prisma',
	'scripts',
	'package.json',
	'package-lock.json',
	'next.config.ts',
	'playwright.config.ts',
	'vitest.config.ts',
	'tsconfig.json',
	'eslint.config.mjs',
	'.github/workflows',
	'.github/e2e-path-filters.yml',
	'.github/e2e-outside-filter.yml',
	'e2e/helpers',
	'e2e/smoke.spec.ts',
	'e2e/mobile-smoke.spec.ts',
	'e2e/public-feature-locks.spec.ts',
	'e2e/learning-hub.spec.ts',
];

/** Changes here select no area and do not force the full end-to-end run. */
export const IGNORED = ['**/*.md', 'docs/**', '.cursor/**'];

const hasExtension = (path) => /\.[a-z0-9]+$/i.test(path.split('/').pop());

/** Filter glob for a repo path: directories cover everything below them. */
export const toGlob = (path) => (hasExtension(path) ? path : `${path}/**`);

/** Every repo path an area owns, in a stable order. */
export function areaPaths(area) {
	return [
		...area.features.map((name) => `src/features/${name}`),
		...area.components.map((name) => `src/components/${name}`),
		...area.paths,
		...area.e2e,
	];
}

/** ESLint `files` globs for an area's TypeScript sources. */
export function eslintFiles(area) {
	return areaPaths(area)
		.filter((path) => path.startsWith('src/'))
		.flatMap((path) => {
			if (!hasExtension(path)) return [`${path}/**/*.{ts,tsx}`];
			return /\.tsx?$/.test(path) ? [path] : [];
		});
}

/** `no-restricted-imports` patterns that match imports of an area's modules. */
export function importPatterns(area) {
	return areaPaths(area)
		.filter((path) => path.startsWith('src/') && !hasExtension(path))
		.flatMap((path) => {
			const alias = `@/${path.slice('src/'.length)}`;
			return [alias, `${alias}/**`];
		});
}
