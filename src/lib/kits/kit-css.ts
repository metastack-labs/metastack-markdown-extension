/**
 * Scopes a kit's CSS to that kit's components and strips anything that could load from the network.
 *
 * The browser parses the CSS (CSSStyleSheet.replaceSync), and this rewrites the parsed rules, so
 * scoping always agrees with how the browser reads the CSS. What survives:
 *
 *  - style rules, each selector prefixed with the kit's scope, so they only match inside its components;
 *  - @media, @supports, @container and @layer blocks around them;
 *  - declarations whose values load nothing: `url()` only with `data:` URLs, no image-set(), element() or src().
 *
 * Everything else (@import, @font-face, @keyframes, @page, nested rules…) is dropped.
 */

export interface CssDeclarationsLike {
	readonly length: number;
	item(index: number): string;
	getPropertyValue(name: string): string;
	getPropertyPriority(name: string): string;
}

export interface CssRuleLike {
	readonly cssText: string;
	readonly selectorText?: string;
	readonly style?: CssDeclarationsLike;
	readonly cssRules?: ArrayLike<CssRuleLike>;
}

/** The selector every rule of a kit is scoped under. */
export function kitScope(kitId: string): string {
	return `.markdown-body [data-kit="${kitId.replace(/["\\]/g, '')}"]`;
}

/** Splits at commas outside brackets, parentheses and strings. */
function splitTopLevel(text: string, separator: ',' | ';'): string[] {
	const parts: string[] = [];
	let depth = 0;
	let quote: string | null = null;
	let start = 0;
	for (let i = 0; i < text.length; i += 1) {
		const char = text[i];
		if (quote) {
			if (char === '\\') i += 1;
			else if (char === quote) quote = null;
		} else if (char === '"' || char === "'") quote = char;
		else if (char === '(' || char === '[') depth += 1;
		else if (char === ')' || char === ']') depth -= 1;
		else if (char === separator && depth === 0) {
			parts.push(text.slice(start, i));
			start = i + 1;
		}
	}
	parts.push(text.slice(start));
	return parts.map((part) => part.trim()).filter(Boolean);
}

const LOADING_FUNCTIONS = /(?:^|[^\w-])(?:-webkit-image-set|image-set|-moz-element|element|image|src|cross-fade)\s*\(/i;

/** True when a declaration value can't make the browser fetch anything except inline `data:` URLs. */
export function isSafeCssValue(value: string): boolean {
	// CSSOM preserves custom property spelling. Escapes/comments can hide loading functions;
	// braces are legal in custom values but must never become rule boundaries when serialized.
	if (/[\\{}]|\/\*/.test(value)) return false;
	if (LOADING_FUNCTIONS.test(value)) return false;
	for (const match of value.matchAll(/url\s*\(\s*(["']?)\s*([^)"'\s]*)/gi)) {
		if (!/^data:/i.test(match[2] ?? '')) return false;
	}
	return true;
}

function safeDeclarations(style: CssDeclarationsLike): string {
	const declarations: string[] = [];
	for (let index = 0; index < style.length; index += 1) {
		const name = style.item(index);
		const value = style.getPropertyValue(name);
		if (!/^(?:--[\w-]+|-?[a-z][a-z0-9-]*)$/i.test(name) || !isSafeCssValue(value)) continue;
		const priority = style.getPropertyPriority(name) === 'important' ? ' !important' : '';
		declarations.push(`${name}: ${value}${priority};`);
	}
	return declarations.join(' ');
}

const GROUPING_RULE = /^@(media|supports|container|layer)\b([^{]*)\{/i;

function scopeRule(rule: CssRuleLike, scope: string): string {
	const text = rule.cssText.trimStart();
	if (text.startsWith('@')) {
		const grouping = GROUPING_RULE.exec(text);
		if (!grouping || !rule.cssRules) return '';
		if (/[\\{}]|\/\*/.test(grouping[2] ?? '')) return '';
		const inner = scopeRules(rule.cssRules, scope);
		return inner ? `@${grouping[1]}${grouping[2]}{\n${inner}\n}` : '';
	}
	if (rule.selectorText === undefined || !rule.style) return '';
	if (/[\\{}]|\/\*/.test(rule.selectorText)) return '';
	const selectors = splitTopLevel(rule.selectorText, ',').map((selector) => `${scope} ${selector}`);
	const declarations = safeDeclarations(rule.style);
	return selectors.length && declarations ? `${selectors.join(', ')} { ${declarations} }` : '';
}

export function scopeRules(rules: ArrayLike<CssRuleLike>, scope: string): string {
	return Array.from(rules, (rule) => scopeRule(rule, scope))
		.filter(Boolean)
		.join('\n');
}
