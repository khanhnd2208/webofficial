import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkMap, findStaleDocs, globToRegExp, parseWaivers } from './check.mjs';

const map = [
	{ doc: 'docs/design.md', watches: ['src/app/*.css', 'src/ui/**'] },
	{ doc: 'docs/routes.md', watches: ['src/app/**/page.tsx'], on: 'add-remove' },
];

test('globs match one segment with * and any depth with **', () => {
	assert.ok(globToRegExp('src/app/*.css').test('src/app/globals.css'));
	assert.ok(!globToRegExp('src/app/*.css').test('src/app/x/globals.css'));
	assert.ok(globToRegExp('src/app/**/page.tsx').test('src/app/page.tsx'));
	assert.ok(globToRegExp('src/app/**/page.tsx').test('src/app/a/b/page.tsx'));
	assert.ok(globToRegExp('src/ui/**').test('src/ui/x/Button.tsx'));
});

test('map check reports missing docs, dead patterns and unregistered docs', () => {
	const problems = checkMap({
		trackedFiles: ['docs/design.md', 'src/app/globals.css', 'docs/orphan.md', 'docs/archive/old.md'],
		docMap: map,
		narrative: {},
		exempt: ['docs/archive/'],
	});
	assert.deepEqual(problems, [
		'docs/design.md watches "src/ui/**", which matches no file',
		'docs/routes.md is in the map but does not exist',
		'docs/routes.md watches "src/app/**/page.tsx", which matches no file',
		'docs/orphan.md is not in scripts/docs/doc-map.mjs (add its watches or list it as narrative)',
	]);
});

test('a watched change without the doc is stale', () => {
	const stale = findStaleDocs({ changes: [{ status: 'M', path: 'src/app/globals.css' }], docMap: map });
	assert.deepEqual([...stale.keys()], ['docs/design.md']);
});

test('changing the doc in the same diff clears it', () => {
	const stale = findStaleDocs({
		changes: [
			{ status: 'M', path: 'src/app/globals.css' },
			{ status: 'M', path: 'docs/design.md' },
		],
		docMap: map,
	});
	assert.equal(stale.size, 0);
});

test('add-remove entries ignore edits but catch new and deleted files', () => {
	const edit = findStaleDocs({ changes: [{ status: 'M', path: 'src/app/a/page.tsx' }], docMap: map });
	assert.equal(edit.size, 0);
	const added = findStaleDocs({ changes: [{ status: 'A', path: 'src/app/a/page.tsx' }], docMap: map });
	assert.deepEqual([...added.keys()], ['docs/routes.md']);
});

test('a trailer with a reason waives one doc; a short reason does not', () => {
	const changes = [{ status: 'M', path: 'src/app/globals.css' }];
	const waived = findStaleDocs({
		changes,
		docMap: map,
		messages: 'fix(ui): x\n\nDocs-not-needed: docs/design.md - only a comment changed\n',
	});
	assert.equal(waived.size, 0);
	assert.equal(parseWaivers('Docs-not-needed: docs/design.md - ok').size, 0);
});
