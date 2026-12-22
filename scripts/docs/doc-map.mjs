/**
 * Which code each current document describes.
 *
 * `npm run docs:check` reads this map. A pull request that changes a watched path must also
 * change the document, or carry a commit trailer that says why the document still holds:
 *
 *   Docs-not-needed: docs/09-DESIGN_SYSTEM.md - only a test id changed
 *
 * Every Markdown file in `docs/` (outside `docs/archive/` and `docs/references/`) must appear
 * here, either with `watches` or in `NARRATIVE_DOCS` with a reason. Every watch pattern must
 * still match a tracked file. Patterns support `*` (one path segment) and `**` (any depth).
 *
 * `on: 'add-remove'` only counts files that were added, deleted or renamed, for documents
 * that list routes or files rather than describe their contents.
 */

/** @typedef {{ doc: string, watches: string[], on?: 'any' | 'add-remove' }} DocEntry */

/** @type {DocEntry[]} */
export const DOC_MAP = [
	{
		doc: 'docs/09-DESIGN_SYSTEM.md',
		watches: [
			'src/app/globals.css',
			'src/app/personal-book.css',
			'src/app/learn.css',
			'src/app/learn-book.css',
			'src/app/book-sheet.css',
			'src/components/site/BookSheet.tsx',
			'src/app/workspace-theme.css',
			'src/components/site/cover/*.css',
			'src/components/site/journey-transition.css',
			'src/components/site/PublicEditorialShell.tsx',
			'src/components/site/SiteHeader.tsx',
			'src/components/site/LearningHubHeader.tsx',
			'src/components/workspace/ui/**',
			'src/components/admin/AdminStudio.module.css',
			'src/components/admin/AdminWorkspace.module.css',
			'src/components/ui/**',
			'scripts/design-lint.mjs',
		],
	},
	{
		doc: 'docs/teaching-ui-standardization.md',
		watches: ['src/components/teaching/ui/styles/**'],
	},
	{
		doc: 'docs/05-BRAND_BRIEF.md',
		watches: ['src/components/site/cover/*.tsx', 'src/components/site/IntroLanding.tsx', 'public/brand/prompts.json'],
	},
	{
		doc: 'docs/01-ROUTE_MAP.md',
		watches: ['src/app/**/page.tsx', 'src/app/**/route.ts'],
		on: 'add-remove',
	},
	{
		doc: 'docs/01-ROUTE_MAP.md',
		watches: ['src/config/routes.ts', 'src/proxy.ts'],
	},
	{
		doc: 'docs/areas.md',
		watches: ['scripts/areas/areas.mjs'],
	},
	{
		doc: 'docs/02-ARCHITECTURE.md',
		watches: ['prisma/schema.prisma', 'next.config.ts', 'src/config/moduleRegistry.ts'],
	},
	{
		doc: 'docs/03-CODING_STANDARDS.md',
		watches: ['src/lib/apiUtils.ts', 'eslint.config.mjs'],
	},
	{
		doc: 'docs/06-CONTENT_INVENTORY.md',
		watches: ['src/content/**'],
		on: 'add-remove',
	},
	{
		doc: 'docs/10-AI_AGENTS.md',
		watches: ['AGENTS.md', '.agents/skills/*/SKILL.md', '.cursor/rules/*.mdc'],
		on: 'add-remove',
	},
	{
		doc: 'docs/active-recall-authoring.md',
		watches: ['scripts/create-active-recall-from-markdown.ts', 'scripts/replace-active-recall-from-markdown.ts'],
	},
	{
		doc: 'docs/arena-assets.md',
		watches: ['src/components/teaching/arena/arenaBosses.ts'],
	},
	{
		doc: 'docs/deployment/VPS.md',
		watches: ['.github/workflows/deploy.yml', 'scripts/deploy-vps.sh', 'ecosystem.config.js'],
	},
	{
		doc: 'docs/deployment/CASE-STUDY.md',
		watches: ['src/components/active-recall/case-study/**'],
		on: 'add-remove',
	},
	{
		doc: 'docs/deployment/TEACHING-GROUPS.md',
		watches: ['src/components/teaching/groups/**'],
		on: 'add-remove',
	},
	{
		doc: 'docs/deployment/LEARN-ANALYTICS.md',
		watches: ['src/app/admin/learn-analytics/**'],
		on: 'add-remove',
	},
	{
		doc: 'docs/docs-freshness.md',
		watches: ['scripts/docs/*.mjs'],
	},
];

/**
 * Documents that describe direction, plans or history rather than one piece of code.
 * Review them when the direction changes; move them to `docs/archive/` when they stop being true.
 * @type {Record<string, string>}
 */
export const NARRATIVE_DOCS = {
	'docs/00-PRODUCT_DIRECTION.md': 'product boundaries and audiences',
	'docs/01-BUSINESS_CONTEXT.md': 'vision and personas',
	'docs/04-ADR_AND_CHANGELOG.md': 'decision log, append-only',
	'docs/08-PROOF_COLLECTION_TEMPLATE.md': 'template for collecting proof',
	'docs/ACTIVE-RECALL-ANALYTICS-PLAN.md': 'plan',
	'docs/deployment/ACTIVE-RECALL-ANALYTICS.md': 'operator runbook',
	'docs/deployment/SECURITY.md': 'pointer to the private infra repo',
	'docs/plans/learn-studio-ux.md': 'plan',
	'docs/plans/pending-work-review.md': 'plan',
	'docs/werewolf-card-decks.md': 'games moved to fun.toiladuykhanh.com',
	'docs/arena-boss-preview/README.md': 'concept previews',
};

/** Folders whose Markdown is history or reference material, not current rules. */
export const EXEMPT_DIRS = ['docs/archive/', 'docs/references/'];
