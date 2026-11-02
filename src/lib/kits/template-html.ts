/**
 * A deliberately small HTML grammar for kit templates. Reject ambiguous markup rather than
 * trying to repair it like a browser. Complete static tags and quoted attributes ensure that
 * removing sections or escaping prop values cannot create a new tag or attribute.
 */
import { isSafeCssValue } from './kit-css.ts';

const SPACE = /[\t\n\f\r ]/;
const RESOURCE_ATTRIBUTES = new Set([
	'src',
	'srcset',
	'poster',
	'background',
	'data',
	'xlink:href',
	'ping',
	'data-local-src',
]);
const CSS_ATTRIBUTES = new Set([
	'fill',
	'stroke',
	'filter',
	'mask',
	'clip-path',
	'cursor',
	'marker',
	'marker-start',
	'marker-mid',
	'marker-end',
]);
const UNSUPPORTED_TAGS = new Set([
	'script',
	'style',
	'textarea',
	'title',
	'xmp',
	'iframe',
	'noembed',
	'noframes',
	'noscript',
	'plaintext',
	// Animation elements can assign resource attributes after sanitization.
	'animate',
	'animatecolor',
	'animatemotion',
	'animatetransform',
	'set',
]);

export interface MarkupProblem {
	readonly offset: number;
	readonly message: string;
}

export function inspectTemplateHtml(source: string): {
	readonly problems: readonly MarkupProblem[];
	readonly resourceProps: ReadonlySet<string>;
} {
	const problems: MarkupProblem[] = [];
	const resourceProps = new Set<string>();
	const fail = (offset: number, message: string) => problems.push({ offset, message });
	let i = 0;
	while (i < source.length) {
		if (source[i] !== '<') {
			i += 1;
			continue;
		}
		const start = i;
		if (source.startsWith('<!--', i)) {
			const end = source.indexOf('-->', i + 4);
			const comment = source.slice(i + 4, end < 0 ? undefined : end);
			if (end < 0 || /--|\{\{|<|^>?->|^>/.test(comment)) {
				fail(i, 'Use a complete HTML comment without markup, template tags or `--` inside');
				break;
			}
			i = end + 3;
			continue;
		}
		const tag = /^<(\/)?([A-Za-z][A-Za-z0-9-]*)/.exec(source.slice(i));
		if (!tag) {
			fail(i, 'Use complete static HTML tags; write `&lt;` for a literal `<`');
			break;
		}
		const tagName = (tag[2] ?? '').toLowerCase();
		if (UNSUPPORTED_TAGS.has(tagName)) fail(i, `Templates can’t contain a \`<${tagName}>\` element`);
		i += tag[0].length;
		const seen = new Set<string>();
		let closed = false;
		while (i < source.length) {
			const beforeSpace = i;
			while (SPACE.test(source[i] ?? '')) i += 1;
			if (source[i] === '>' || source.startsWith('/>', i)) {
				i += source[i] === '>' ? 1 : 2;
				closed = true;
				break;
			}
			const attribute = /^[A-Za-z_:][A-Za-z0-9:._-]*/.exec(source.slice(i));
			if (tag[1] || i === beforeSpace || !attribute) {
				fail(i, 'Use static attribute names separated by spaces, with values inside quotes');
				return { problems, resourceProps };
			}
			const offset = i;
			const name = attribute[0].toLowerCase();
			if (seen.has(name)) fail(i, `Remove the duplicate \`${name}\` attribute`);
			seen.add(name);
			i += attribute[0].length;
			const afterName = i;
			while (SPACE.test(source[i] ?? '')) i += 1;
			let value: string | null = null;
			if (source[i] === '=') {
				i += 1;
				while (SPACE.test(source[i] ?? '')) i += 1;
				const quote = source[i];
				if (quote !== '"' && quote !== "'") {
					fail(i, `Put the \`${name}\` value inside quotes`);
					return { problems, resourceProps };
				}
				const end = source.indexOf(quote, i + 1);
				if (end < 0) {
					fail(i, `Close the \`${name}\` attribute's quote`);
					break;
				}
				value = source.slice(i + 1, end);
				i = end + 1;
			} else i = afterName;
			if (RESOURCE_ATTRIBUTES.has(name) || (name === 'href' && tagName !== 'a' && tagName !== 'area')) {
				const prop = /^\{\{\s*([A-Za-z_][A-Za-z0-9_]*)\s*\}\}$/.exec(value ?? '')?.[1];
				if (!prop) {
					fail(
						offset,
						`Templates can’t load from the internet themselves; use one whole document prop, like \`${name}="{{src}}"\`, without fixed text or sections`
					);
				} else resourceProps.add(prop);
			}
			// SVG presentation attributes also accept URLs, but only local fragment references here.
			if (
				CSS_ATTRIBUTES.has(name) &&
				value &&
				(/[&\\]|\{\{/.test(value) ||
					(!/^url\(["']?#[\w:.-]+["']?\)$/.test(value) && (!isSafeCssValue(value) || /url\s*\(/i.test(value))))
			) {
				fail(offset, `Use a plain value or local \`url(#id)\` for \`${name}\`; put other styling in CSS`);
			}
		}
		if (!closed) {
			fail(start, 'Close the HTML tag with `>`');
			break;
		}
	}
	return { problems, resourceProps };
}
