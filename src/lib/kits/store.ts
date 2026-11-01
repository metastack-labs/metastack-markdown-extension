/** Installed component kits, as kept in `storage.local`. Each kit is stored as the file the user gave. */
import { type Kit, type KitProblem, parseKit } from './kit.ts';

export const KITS_KEY = 'componentKits';
export const MAX_INSTALLED_KITS = 50;
/** All installed kit files together; well inside the browser's 10 MB for extension storage. */
export const MAX_INSTALLED_BYTES = 4 * 1024 * 1024;
export const BUILT_IN_KIT_ID = 'metastack';

export interface StoredKit {
	readonly id: string;
	readonly source: string;
	readonly enabled: boolean;
	readonly installedAt: number;
}

export interface StoredKits {
	readonly builtInEnabled: boolean;
	readonly kits: readonly StoredKit[];
}

export const EMPTY_STORED_KITS: StoredKits = { builtInEnabled: true, kits: [] };

/** Validates whatever is in storage (it may come from an older version, or be damaged). */
export function normaliseStoredKits(value: unknown): StoredKits {
	if (!value || typeof value !== 'object') return EMPTY_STORED_KITS;
	const { builtInEnabled, kits } = value as Record<string, unknown>;
	const valid: StoredKit[] = [];
	const seen = new Set<string>();
	for (const item of Array.isArray(kits) ? kits : []) {
		if (!item || typeof item !== 'object') continue;
		const { id, source, enabled, installedAt } = item as Record<string, unknown>;
		if (typeof id !== 'string' || typeof source !== 'string' || seen.has(id)) continue;
		seen.add(id);
		valid.push({
			id,
			source,
			enabled: enabled !== false,
			installedAt: typeof installedAt === 'number' ? installedAt : 0,
		});
	}
	return { builtInEnabled: builtInEnabled !== false, kits: valid.slice(0, MAX_INSTALLED_KITS) };
}

export type InstallResult =
	| { readonly stored: StoredKits; readonly kit: Kit; readonly replaced: boolean; readonly problems?: undefined }
	| { readonly stored?: undefined; readonly kit?: undefined; readonly problems: readonly KitProblem[] };

/** Adds a kit, or replaces the installed kit with the same id (its name). */
export function installKit(stored: StoredKits, source: string, now: number): InstallResult {
	const parsed = parseKit(source);
	if (!parsed) {
		return {
			problems: [{ line: 1, message: 'This isn’t a component kit: add `kit: Your kit name` to its front matter' }],
		};
	}
	if (!parsed.kit) return { problems: parsed.problems };
	const { kit } = parsed;
	const existing = stored.kits.find((item) => item.id === kit.id);
	if (!existing && stored.kits.length >= MAX_INSTALLED_KITS) {
		return { problems: [{ line: 1, message: `You can install up to ${MAX_INSTALLED_KITS} kits; remove one first` }] };
	}
	const othersBytes = stored.kits.reduce((total, item) => total + (item.id === kit.id ? 0 : item.source.length), 0);
	if (othersBytes + source.length > MAX_INSTALLED_BYTES) {
		return { problems: [{ line: 1, message: 'Installed kits are limited to 4 MB in total; remove one first' }] };
	}
	const entry: StoredKit = { id: kit.id, source, enabled: true, installedAt: existing?.installedAt ?? now };
	const kits = existing ? stored.kits.map((item) => (item.id === kit.id ? entry : item)) : [...stored.kits, entry];
	return { stored: { ...stored, kits }, kit, replaced: existing !== undefined };
}

export function removeKit(stored: StoredKits, id: string): StoredKits {
	return { ...stored, kits: stored.kits.filter((item) => item.id !== id) };
}

export function setKitEnabled(stored: StoredKits, id: string, enabled: boolean): StoredKits {
	if (id === BUILT_IN_KIT_ID && !stored.kits.some((item) => item.id === id))
		return { ...stored, builtInEnabled: enabled };
	return { ...stored, kits: stored.kits.map((item) => (item.id === id ? { ...item, enabled } : item)) };
}
