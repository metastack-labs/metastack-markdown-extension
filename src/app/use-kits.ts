import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { browser } from 'wxt/browser';
import builtInSource from '../kits/metastack.kit.md?raw';
import starterSource from '../kits/starter.kit.md?raw';
import { type Kit, type KitProblem, parseKit } from '../lib/kits/kit.ts';
import { kitScope, scopeRules } from '../lib/kits/kit-css.ts';
import {
	BUILT_IN_KIT_ID,
	createKitWriter,
	EMPTY_STORED_KITS,
	installKit,
	KITS_KEY,
	type KitTarget,
	normaliseStoredKits,
	removeKit,
	type StoredKits,
	setKitEnabled,
} from '../lib/kits/store.ts';

export const STARTER_KIT_SOURCE: string = starterSource;

const BUILT_IN_KIT: Kit = (() => {
	const parsed = parseKit(builtInSource);
	if (!parsed?.kit) throw new Error(`The built-in kit is invalid: ${JSON.stringify(parsed?.problems)}`);
	return parsed.kit;
})();

export interface InstalledKit {
	readonly id: string;
	readonly name: string;
	readonly source: string;
	readonly enabled: boolean;
	readonly builtIn: boolean;
	/** Null when a stored kit no longer parses (it came from an older version, say). */
	readonly kit: Kit | null;
	readonly problems: readonly KitProblem[];
}

export type InstallOutcome =
	| { readonly kit: Kit; readonly replaced: boolean; readonly problems?: undefined }
	| { readonly kit?: undefined; readonly problems: readonly KitProblem[] };

export interface Kits {
	readonly ready: boolean;
	readonly error: string | null;
	/** The built-in kit first, then installed kits in the order they were added. */
	readonly list: readonly InstalledKit[];
	/** Enabled kits, lowest priority first: a later kit's component wins over an earlier one's. */
	readonly active: readonly Kit[];
	readonly install: (source: string) => Promise<InstallOutcome>;
	/** Null on success; an actionable message if saving failed. */
	readonly remove: (id: string) => Promise<string | null>;
	readonly setEnabled: (target: KitTarget, enabled: boolean) => Promise<string | null>;
}

const SAVE_ERROR = 'Couldn’t save your kits in this browser. Free some local storage and try again.';

export function useKits(): Kits {
	const [stored, setStored] = useState<StoredKits>(EMPTY_STORED_KITS);
	const [ready, setReady] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const loaded = useRef(false);
	const latest = useRef(stored);
	latest.current = stored;

	useEffect(() => {
		let cancelled = false;
		void browser.storage.local
			.get(KITS_KEY)
			.then((result) => {
				if (cancelled) return;
				latest.current = normaliseStoredKits(result[KITS_KEY]);
				setStored(latest.current);
				loaded.current = true;
				setReady(true);
			})
			.catch(() => {
				if (!cancelled) setError('Couldn’t load your saved kits. Reopen this workspace to try again.');
			});
		// Other workspace tabs install and remove kits too.
		const onChanged = (changes: Record<string, { newValue?: unknown }>, area: string) => {
			if (area === 'local' && KITS_KEY in changes) {
				latest.current = normaliseStoredKits(changes[KITS_KEY]?.newValue);
				setStored(latest.current);
			}
		};
		browser.storage.onChanged.addListener(onChanged);
		return () => {
			cancelled = true;
			browser.storage.onChanged.removeListener(onChanged);
		};
	}, []);

	const save = useMemo(
		() =>
			createKitWriter(
				() => {
					if (!loaded.current) throw new Error('Kits have not loaded');
					return latest.current;
				},
				(next) => browser.storage.local.set({ [KITS_KEY]: next }),
				(next) => {
					latest.current = next;
					setStored(next);
				}
			),
		[]
	);

	const list = useMemo<InstalledKit[]>(() => {
		const installed = stored.kits.map((entry): InstalledKit => {
			const parsed = parseKit(entry.source);
			return {
				id: entry.id,
				name: parsed?.kit?.name ?? entry.id,
				source: entry.source,
				enabled: entry.enabled,
				builtIn: false,
				kit: parsed?.kit ?? null,
				problems: parsed?.problems ?? [],
			};
		});
		const builtIn: InstalledKit = {
			id: BUILT_IN_KIT_ID,
			name: BUILT_IN_KIT.name,
			source: builtInSource,
			enabled: stored.builtInEnabled,
			builtIn: true,
			kit: BUILT_IN_KIT,
			problems: [],
		};
		return [builtIn, ...installed];
	}, [stored]);

	const active = useMemo<Kit[]>(() => {
		// An installed kit with the built-in's name replaces it entirely, styles included.
		const replaced = new Set(list.filter((entry) => !entry.builtIn && entry.enabled).map((entry) => entry.id));
		return list.flatMap((entry) =>
			entry.enabled && entry.kit && !(entry.builtIn && replaced.has(entry.id)) ? [entry.kit] : []
		);
	}, [list]);

	const install = useCallback(
		async (source: string): Promise<InstallOutcome> => {
			try {
				return await save<InstallOutcome>((current) => {
					const result = installKit(current, source, Date.now());
					return result.stored
						? { next: result.stored, result: { kit: result.kit, replaced: result.replaced } }
						: { result: { problems: result.problems } };
				});
			} catch {
				return { problems: [{ line: 1, message: SAVE_ERROR }] };
			}
		},
		[save]
	);

	const remove = useCallback(
		async (id: string): Promise<string | null> => {
			try {
				return await save((current) => ({ next: removeKit(current, id), result: null }));
			} catch {
				return SAVE_ERROR;
			}
		},
		[save]
	);
	const setEnabled = useCallback(
		async (target: KitTarget, enabled: boolean): Promise<string | null> => {
			try {
				return await save((current) => ({ next: setKitEnabled(current, target, enabled), result: null }));
			} catch {
				return SAVE_ERROR;
			}
		},
		[save]
	);

	return useMemo(
		() => ({ ready, error, list, active, install, remove, setEnabled }),
		[ready, error, list, active, install, remove, setEnabled]
	);
}

/* ── Styles: each kit's CSS, scoped to its components, as one adopted stylesheet ── */

const sheets = new Map<string, { readonly css: string; readonly sheet: CSSStyleSheet }>();

function scopedSheet(kit: Kit): CSSStyleSheet {
	// The browser parses the CSS; kit-css.ts rewrites the parsed rules, so scoping matches what applies.
	const parsed = new CSSStyleSheet();
	parsed.replaceSync(kit.css);
	const scoped = new CSSStyleSheet();
	scoped.replaceSync(scopeRules(parsed.cssRules, kitScope(kit.id)));
	return scoped;
}

/** Applies the CSS of `kits`; when two share an id, the later one's CSS wins. */
export function useKitStyles(kits: readonly Kit[]): void {
	useEffect(() => {
		const byId = new Map<string, Kit>();
		for (const kit of kits) byId.set(kit.id, kit);
		const next: CSSStyleSheet[] = [];
		for (const kit of byId.values()) {
			let entry = sheets.get(kit.id);
			if (entry?.css !== kit.css) {
				entry = { css: kit.css, sheet: scopedSheet(kit) };
				sheets.set(kit.id, entry);
			}
			next.push(entry.sheet);
		}
		document.adoptedStyleSheets = next;
	}, [kits]);
}
