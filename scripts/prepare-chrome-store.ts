/** Assemble an upload handoff after `bun run check && bun run zip && bun run verify:sources`. */

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path: string) => readFile(join(root, path), 'utf8');
const git = (...args: string[]) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
const hash = (data: string | Uint8Array) => createHash('sha256').update(data).digest('hex');
const pkg = JSON.parse(await read('package.json')) as { name: string; version: string };
const locale = JSON.parse(await read('public/_locales/en/messages.json')) as Record<string, { message: string }>;
const listing = await read('docs/store-listing.md');
const submission = await read('docs/chrome-submission.md');
const chromeZip = `${pkg.name}-${pkg.version}-chrome.zip`;
const archive = join(root, '.output', chromeZip);
const zipManifest = JSON.parse(execFileSync('unzip', ['-p', archive, 'manifest.json'], { encoding: 'utf8' }));
if (zipManifest.manifest_version !== 3 || zipManifest.version !== pkg.version) {
	throw new Error('Build and zip the current Chrome version before preparing the store handoff');
}
const zipLocale = JSON.parse(execFileSync('unzip', ['-p', archive, '_locales/en/messages.json'], { encoding: 'utf8' }));
if (JSON.stringify(zipLocale) !== JSON.stringify(locale))
	throw new Error('The ZIP has stale name/description metadata');
const entries = execFileSync('unzip', ['-Z1', archive], { encoding: 'utf8' }).trim().split('\n');
if (entries.some((name) => /(^|\/)(?:\.env[^/]*|\.git|node_modules)(?:\/|$)|\.(?:pem|key)$/i.test(name))) {
	throw new Error('Unexpected development or credential file in the upload ZIP');
}
// The ZIP must contain precisely the same files that the manifest checks inspected.
const built = join(root, '.output/chrome-mv3');
async function filesIn(dir: string, prefix = ''): Promise<string[]> {
	const files: string[] = [];
	for (const item of await readdir(dir, { withFileTypes: true })) {
		const relative = prefix + item.name;
		if (item.isDirectory()) files.push(...(await filesIn(join(dir, item.name), `${relative}/`)));
		else files.push(relative);
	}
	return files.sort();
}
const archiveFiles = entries.filter((name) => !name.endsWith('/')).sort();
if (JSON.stringify(archiveFiles) !== JSON.stringify(await filesIn(built)))
	throw new Error('ZIP file list differs from build');
for (const file of archiveFiles) {
	const packed = execFileSync('unzip', ['-p', archive, file], { maxBuffer: 32 * 1024 * 1024 });
	if (hash(packed) !== hash(await readFile(join(built, file)))) throw new Error(`ZIP is stale: ${file}`);
}

const output = join(root, '.output/chrome-web-store', pkg.version);
await mkdir(join(output, 'images'), { recursive: true });
const write = (name: string, value: string) => writeFile(join(output, name), value);
const description = /## Description[\s\S]*?```text\n([\s\S]*?)\n```/.exec(listing)?.[1];
const reviewer = /## Reviewer instructions\n\n```text\n([\s\S]*?)\n```/.exec(submission)?.[1];
const privacy = /\*\*Privacy practices\*\*\n([\s\S]*?)\n## Firefox/.exec(listing)?.[1];
if (!description || !reviewer || !privacy) throw new Error('Missing listing, privacy or reviewer copy');
await copyFile(archive, join(output, chromeZip));
await write('listing-description.txt', `${description}\n`);
await write('reviewer-instructions.txt', `${reviewer}\n`);
await write('privacy-practices.md', `# Privacy practices\n${privacy}\n`);
await write('submission-checklist.md', submission);
await write('PRIVACY.md', await read('PRIVACY.md'));
await write(
	'listing-fields.json',
	`${JSON.stringify(
		{
			name: locale.extensionName?.message,
			summary: locale.extensionDescription?.message,
			language: 'English',
			category: 'Developer Tools',
			homepage: 'https://github.com/metastack-labs/metastack-markdown-extension',
			support: 'https://github.com/metastack-labs/metastack-markdown-extension/issues',
			privacyPolicy: 'https://github.com/metastack-labs/metastack-markdown-extension/blob/main/PRIVACY.md',
		},
		null,
		2
	)}\n`
);
await copyFile(join(root, 'public/icons/128.png'), join(output, 'images/icon-128.png'));
for (const name of ['welcome', 'reading', 'folders', 'settings']) {
	await copyFile(
		join(root, `assets/brand/store/screenshot-${name}.v2.png`),
		join(output, `images/screenshot-${name}.png`)
	);
}
for (const [source, target] of [
	['promo-small.v1.png', 'promo-small.png'],
	['marquee.v1.png', 'marquee.png'],
]) {
	await copyFile(join(root, `assets/brand/store/${source}`), join(output, `images/${target}`));
}
const status = git('status', '--porcelain');
await write(
	'release-record.json',
	`${JSON.stringify(
		{
			product: locale.extensionName?.message,
			version: pkg.version,
			preparedAt: new Date().toISOString(),
			sourceCommit: git('rev-parse', 'HEAD'),
			sourceTree: git('rev-parse', 'HEAD^{tree}'),
			workingTreeClean: status === '',
			workingTreeStatus: status,
			node: process.version,
			bun: execFileSync('bun', ['--version'], { encoding: 'utf8' }).trim(),
			lockfileSha256: hash(await readFile(join(root, 'bun.lock'))),
			packageSha256: hash(await readFile(archive)),
			archiveMatchesBuild: true,
			publication: 'Not submitted. See submission-checklist.md before uploading.',
			validation: 'See validation.md supplied with this candidate; this assembly script does not run tests.',
		},
		null,
		2
	)}\n`
);
const sums: string[] = [];
for (const file of await filesIn(output)) {
	if (file !== 'SHA256SUMS.txt') sums.push(`${hash(await readFile(join(output, file)))}  ${file}`);
}
await write('SHA256SUMS.txt', `${sums.join('\n')}\n`);
console.log(`Prepared ${output}\nChrome ZIP matches every built file; ${archiveFiles.length} package files verified.`);
