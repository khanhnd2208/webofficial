import { describe, expect, it } from 'vitest';

const pages = import.meta.glob<string>('./**/page.tsx', {
	eager: true,
	query: '?raw',
	import: 'default',
});

/** Load nothing; they only forward an old address. */
const REDIRECT_PAGES = [
	'./teaching/page.tsx',
	'./teaching/import/page.tsx',
	'./teaching/new/page.tsx',
	'./teaching/[classId]/page.tsx',
	'./teaching/[classId]/attendance-board/page.tsx',
	'./teaching/[classId]/gradebook/page.tsx',
	'./teaching/[classId]/public/page.tsx',
	'./teaching/[classId]/roster/page.tsx',
	'./teaching/[classId]/sessions/page.tsx',
	'./teaching/[classId]/settings/page.tsx',
	'./tools/active-recall/page.tsx',
	'./tools/active-recall/new/page.tsx',
];

const GUARD_FIRST =
	/export default async function \w+\([\s\S]*?\) \{\n\tconst denied = await requireAdmin\(\);\n\tif \(denied\) return denied;\n/;

describe('admin page guards', () => {
	it.each(Object.entries(pages).filter(([path]) => !REDIRECT_PAGES.includes(path)))(
		'%s checks the role before anything else',
		(_, source) => {
			expect(source).toMatch(GUARD_FIRST);
			// Metadata runs apart from the page, so it must not load data.
			expect(source).not.toContain('generateMetadata');
		},
	);

	it.each(REDIRECT_PAGES)('%s only forwards', (path) => {
		const imports = [...pages[path].matchAll(/from '([^']+)'/g)].map((match) => match[1]);
		expect(['next/navigation', '@/config/routes', '@/lib/navigation/hrefWithSearch']).toEqual(
			expect.arrayContaining(imports),
		);
	});
});
