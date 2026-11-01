/** Reformat the supplied captures for the Chrome Web Store; never crop or recreate product UI. */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = (path: string) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const screenshots = [
	['welcome-screen', 'welcome'],
	['reading-view', 'reading'],
	['folder-browser', 'folders'],
	['reading-settings', 'settings'],
] as const;

await mkdir(root('assets/brand/store'), { recursive: true });
for (const [source, name] of screenshots) {
	const file = root(`assets/brand/store/screenshot-${name}.v1.png`);
	const output = await sharp(root(`assets/screenshots/${source}.webp`))
		.resize(1280, 800, { fit: 'contain', background: '#ffffff', withoutEnlargement: true })
		.flatten({ background: '#ffffff' })
		.removeAlpha()
		.png({ compressionLevel: 9 })
		.toBuffer();
	const existing = await readFile(file).catch((error: NodeJS.ErrnoException) => {
		if (error.code !== 'ENOENT') throw error;
		return null;
	});
	if (existing && !existing.equals(output)) throw new Error(`Create a new version instead of overwriting ${file}`);
	if (!existing) await writeFile(file, output, { flag: 'wx' });
	const metadata = await sharp(file).metadata();
	if (metadata.width !== 1280 || metadata.height !== 800 || metadata.hasAlpha) {
		throw new Error(`Invalid screenshot dimensions or transparency: ${file}`);
	}
	console.log(`${file}: 1280×800 RGB PNG, ${output.length} bytes`);
}
