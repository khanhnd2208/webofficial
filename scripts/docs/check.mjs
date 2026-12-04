#!/usr/bin/env node
/**
 * Keeps documents in step with the code they describe. See docs/docs-freshness.md.
 *
 *   node scripts/docs/check.mjs                       map check + diff against origin/main
 *   node scripts/docs/check.mjs --map-only            map check only
 *   node scripts/docs/check.mjs --base <sha> --head <sha> --commits <n> --message-head <sha>
 */
import { execFileSync } from 'node:child_process';
import { DOC_MAP, EXEMPT_DIRS, NARRATIVE_DOCS } from './doc-map.mjs';

const TRAILER = 'Docs-not-needed';

/** Turns a watch pattern into a regular expression. `*` is one segment, `**` any depth. */
export function globToRegExp(pattern) {
	let out = '';
	for (let i = 0; i < pattern.length; i += 1) {
		const ch = pattern[i];
		if (ch === '*' && pattern[i + 1] === '*') {
			const slash = pattern[i + 2] === '/';
			out += slash ? '(?:.*/)?' : '.*';
			i += slash ? 2 : 1;
		} else if (ch === '*') out += '[^/]*';
		else out += /[.+?^${}()|[\]\\]/.test(ch) ? `\\${ch}` : ch;
	}
	return new RegExp(`^${out}$`);
}

/** Problems with the map itself: unknown docs, dead patterns, unregistered docs. */
export function checkMap({ trackedFiles, docMap = DOC_MAP, narrative = NARRATIVE_DOCS, exempt = EXEMPT_DIRS }) {
	const problems = [];
	const tracked = new Set(trackedFiles);
	const registered = new Set([...docMap.map((e) => e.doc), ...Object.keys(narrative)]);
	for (const entry of docMap) {
		if (!tracked.has(entry.doc)) problems.push(`${entry.doc} is in the map but does not exist`);
		for (const pattern of entry.watches) {
			const re = globToRegExp(pattern);
			if (!trackedFiles.some((f) => re.test(f))) {
				problems.push(`${entry.doc} watches "${pattern}", which matches no file`);
			}
		}
	}
	for (const doc of Object.keys(narrative)) {
		if (!tracked.has(doc)) problems.push(`${doc} is listed as narrative but does not exist`);
	}
	for (const file of trackedFiles) {
		if (!file.startsWith('docs/') || !file.endsWith('.md')) continue;
		if (exempt.some((dir) => file.startsWith(dir))) continue;
		if (!registered.has(file)) {
			problems.push(`${file} is not in scripts/docs/doc-map.mjs (add its watches or list it as narrative)`);
		}
	}
	return problems;
}

/** Parses `Docs-not-needed: <doc or *> - <reason>` trailers from commit messages. */
export function parseWaivers(messages) {
	const waivers = new Map();
	const re = new RegExp(`^${TRAILER}:\\s*(\\S+)\\s+[-–—]\\s+(.{8,})$`, 'gm');
	for (const match of messages.matchAll(re)) waivers.set(match[1], match[2].trim());
	return waivers;
}

/**
 * Documents whose watched code changed in this diff while the document did not.
 * @param {{ status: string, path: string }[]} changes  name-status rows (A, M, D, R)
 */
export function findStaleDocs({ changes, messages = '', docMap = DOC_MAP }) {
	const changedPaths = new Set(changes.map((c) => c.path));
	const waivers = parseWaivers(messages);
	const stale = new Map();
	for (const entry of docMap) {
		if (changedPaths.has(entry.doc)) continue;
		if (waivers.has(entry.doc) || waivers.has('*')) continue;
		const res = entry.watches.map(globToRegExp);
		const hits = changes.filter(
			(c) => (entry.on !== 'add-remove' || c.status !== 'M') && res.some((re) => re.test(c.path)),
		);
		if (hits.length === 0) continue;
		const list = stale.get(entry.doc) ?? [];
		stale.set(entry.doc, [...list, ...hits.map((h) => h.path)]);
	}
	return stale;
}

function git(args) {
	return execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

function parseNameStatus(text) {
	const rows = [];
	for (const line of text.split('\n').filter(Boolean)) {
		const [status, ...paths] = line.split('\t');
		const kind = status[0];
		if (kind === 'R' || kind === 'C') {
			rows.push({ status: 'D', path: paths[0] }, { status: 'A', path: paths[1] });
		} else rows.push({ status: kind, path: paths[0] });
	}
	return rows;
}

function arg(name) {
	const i = process.argv.indexOf(name);
	return i === -1 ? undefined : process.argv[i + 1];
}

function main() {
	const problems = checkMap({ trackedFiles: git(['ls-files']).split('\n').filter(Boolean) });
	if (problems.length) {
		console.error('Document map problems:');
		for (const p of problems) console.error(`  - ${p}`);
		process.exit(1);
	}
	if (process.argv.includes('--map-only')) {
		console.log('Document map OK.');
		return;
	}

	const head = arg('--head') ?? 'HEAD';
	const base = arg('--base') ?? git(['merge-base', 'origin/main', head]).trim();
	const commits = arg('--commits');
	const messageHead = arg('--message-head') ?? head;
	const changes = parseNameStatus(git(['diff', '--name-status', '-M', base, head]));
	const messages = commits
		? git(['log', '--format=%B', '-n', commits, messageHead])
		: git(['log', '--format=%B', `${base}..${messageHead}`]);

	const stale = findStaleDocs({ changes, messages });
	if (stale.size === 0) {
		console.log('Documents are in step with the code.');
		return;
	}
	console.error('These documents describe code that changed, but they did not change:\n');
	for (const [doc, paths] of stale) {
		console.error(`  ${doc}`);
		for (const p of [...new Set(paths)].slice(0, 8)) console.error(`      ${p}`);
	}
	console.error(
		`\nUpdate each document, or add a commit trailer that says why it still holds:\n` +
			`  ${TRAILER}: <doc path> - <reason>\n`,
	);
	process.exit(1);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
