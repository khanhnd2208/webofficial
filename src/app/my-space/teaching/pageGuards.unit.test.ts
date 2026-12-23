import { describe, expect, it } from 'vitest';

const pages = import.meta.glob<string>('./**/page.tsx', {
	eager: true,
	query: '?raw',
	import: 'default',
});

/** Pages that write or show admin data. The others limit what they load to the viewer's classes. */
const ADMIN_PAGES = [
	'./courses/[courseId]/case-study/page.tsx',
	'./courses/[courseId]/letters/page.tsx',
	'./courses/[courseId]/recall/[deckId]/page.tsx',
	'./courses/[courseId]/recall/new/page.tsx',
	'./import/page.tsx',
	'./new/page.tsx',
];

/** Loads nothing; it only forwards an old address. */
const REDIRECT_PAGES = ['./recall-analytics/page.tsx'];

describe('teaching page guards', () => {
	it.each(Object.entries(pages).filter(([path]) => !REDIRECT_PAGES.includes(path)))(
		'%s checks who is asking',
		(path, source) => {
			const guard = ADMIN_PAGES.includes(path)
				? 'await getTeachingAdmin()'
				: 'await getTeachingViewer()';
			expect(source).toContain(guard);
		},
	);

	it('covers every admin page', () => {
		expect(Object.keys(pages)).toEqual(expect.arrayContaining(ADMIN_PAGES));
	});
});
