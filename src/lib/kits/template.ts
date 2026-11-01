/**
 * Component templates: HTML with a few Mustache-style tags, filled in without running any code.
 *
 *   {{name}}                    a prop's value, HTML-escaped
 *   {{children}}                the Markdown between the tags, rendered (only between HTML tags)
 *   {{id}}                      an id unique to this use, for aria-labelledby and similar
 *   {{count}}                   how many items the children's list has
 *   {{#name}}…{{/name}}         shown when `name` has a value (true, or not empty)
 *   {{^name}}…{{/name}}         shown when it doesn't
 *   {{#name=value}}…{{/name}}   shown when `name` is exactly `value` ({{^name=value}} when it isn't)
 *   {{#items}}…{{/items}}       repeated for each item of the children's list, with {{item}} (the item,
 *                               rendered), {{number}} (1, 2, …) and {{index}} (0, 1, …); {{^items}} when
 *                               the children aren't a list
 *   {{! a comment }}
 */

export type TemplateNode =
	| { readonly type: 'text'; readonly value: string }
	| { readonly type: 'value'; readonly name: string }
	| { readonly type: 'html'; readonly name: 'children' | 'item' }
	| {
			readonly type: 'section';
			readonly name: string;
			readonly equals: string | null;
			readonly inverted: boolean;
			readonly nodes: readonly TemplateNode[];
	  };

export interface Template {
	readonly nodes: readonly TemplateNode[];
	/** Prop names the template reads (reserved names excluded). */
	readonly references: ReadonlySet<string>;
	readonly usesChildren: boolean;
	readonly usesItems: boolean;
	/** Lower-case name of the first element, which decides whether the component is inline. */
	readonly rootTag: string | null;
}

export interface TemplateError {
	readonly message: string;
	/** Character offset in the template source. */
	readonly offset: number;
}

export type CompileResult =
	| { readonly template: Template; readonly errors?: undefined }
	| { readonly template?: undefined; readonly errors: readonly TemplateError[] };

/** Names with a fixed meaning; a component can't have props called these. */
export const RESERVED_NAMES: ReadonlySet<string> = new Set([
	'children',
	'items',
	'item',
	'number',
	'index',
	'count',
	'id',
]);
const ITEM_SCOPE = new Set(['item', 'number', 'index']);
const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const TAG = /\{\{([\s\S]*?)\}\}/g;

type HtmlContext = 'text' | 'tag' | 'double' | 'single' | 'comment';

/** Advances a rough HTML tokenizer over static template text, to know where each tag lands. */
function advance(context: HtmlContext, text: string): HtmlContext {
	let state = context;
	for (let i = 0; i < text.length; i += 1) {
		const char = text[i];
		if (state === 'text') {
			if (text.startsWith('<!--', i)) {
				state = 'comment';
				i += 3;
			} else if (char === '<' && /[A-Za-z/!?]/.test(text[i + 1] ?? '')) state = 'tag';
		} else if (state === 'tag') {
			if (char === '"') state = 'double';
			else if (char === "'") state = 'single';
			else if (char === '>') state = 'text';
		} else if (state === 'double') {
			if (char === '"') state = 'tag';
		} else if (state === 'single') {
			if (char === "'") state = 'tag';
		} else if (text.startsWith('-->', i)) {
			state = 'text';
			i += 2;
		}
	}
	return state;
}

interface OpenSection {
	readonly name: string;
	readonly equals: string | null;
	readonly inverted: boolean;
	readonly nodes: TemplateNode[];
	readonly offset: number;
}

export function compileTemplate(source: string): CompileResult {
	const errors: TemplateError[] = [];
	const references = new Set<string>();
	let usesChildren = false;
	let usesItems = false;
	const root: TemplateNode[] = [];
	const stack: OpenSection[] = [];
	const current = () => stack.at(-1)?.nodes ?? root;
	const inItems = () => stack.some((section) => section.name === 'items' && !section.inverted);
	// Updated by pushText as static text goes by; widened so TypeScript doesn't narrow it to 'text'.
	let context = 'text' as HtmlContext;
	let last = 0;

	const pushText = (text: string, offset: number) => {
		if (!text) return;
		const stray = text.indexOf('{{');
		if (stray >= 0) errors.push({ message: '`{{` is never closed with `}}`', offset: offset + stray });
		current().push({ type: 'text', value: text });
		context = advance(context, text);
	};

	for (const match of source.matchAll(TAG)) {
		const offset = match.index;
		pushText(source.slice(last, offset), last);
		last = offset + match[0].length;
		const body = (match[1] ?? '').trim();
		const sigil = body[0] === '#' || body[0] === '^' || body[0] === '/' || body[0] === '!' ? body[0] : '';
		if (sigil === '!') continue;
		const expression = body.slice(sigil.length).trim();
		const equalsAt = expression.indexOf('=');
		const name = (equalsAt >= 0 ? expression.slice(0, equalsAt) : expression).trim();
		const equals =
			equalsAt >= 0
				? expression
						.slice(equalsAt + 1)
						.trim()
						.replace(/^(["'])(.*)\1$/, '$2')
				: null;

		if (!NAME.test(name)) {
			errors.push({ message: `\`{{${body}}}\` isn't a valid tag; names use letters, digits and _`, offset });
			continue;
		}
		if (ITEM_SCOPE.has(name) && !inItems()) {
			errors.push({ message: `\`{{${name}}}\` only works inside \`{{#items}}…{{/items}}\``, offset });
			continue;
		}

		if (sigil === '/') {
			const open = stack.pop();
			if (!open) {
				errors.push({ message: `\`{{/${name}}}\` closes a section that was never opened`, offset });
				continue;
			}
			if (open.name !== name) {
				errors.push({
					message: `\`{{/${name}}}\` closes \`{{#${open.name}}}\`; close it with \`{{/${open.name}}}\``,
					offset,
				});
			}
			const node: TemplateNode = {
				type: 'section',
				name: open.name,
				equals: open.equals,
				inverted: open.inverted,
				nodes: open.nodes,
			};
			current().push(node);
			continue;
		}

		if (sigil === '#' || sigil === '^') {
			if (name === 'items' && equals !== null) {
				errors.push({ message: "`{{#items}}` repeats the list; it can't compare with `=`", offset });
			}
			if (name === 'items') usesItems = true;
			else if (name === 'children') usesChildren = true;
			else if (!RESERVED_NAMES.has(name)) references.add(name);
			stack.push({ name, equals, inverted: sigil === '^', nodes: [], offset });
			continue;
		}

		if (equals !== null) {
			errors.push({
				message: `\`{{${body}}}\` compares a value; use it as a section: \`{{#${body}}}…{{/${name}}}\``,
				offset,
			});
			continue;
		}
		if (name === 'items') {
			errors.push({ message: 'Use `{{#items}}…{{/items}}` to repeat the list, with `{{item}}` inside', offset });
			continue;
		}
		const html = name === 'children' || name === 'item';
		if (html && context !== 'text' && context !== 'comment') {
			errors.push({ message: `\`{{${name}}}\` is HTML, so it can only go between tags, not inside one`, offset });
			continue;
		}
		if (!html && context === 'tag') {
			errors.push({ message: `Put \`{{${name}}}\` inside quotes, like \`attribute="{{${name}}}"\``, offset });
			continue;
		}
		if (name === 'children') usesChildren = true;
		if (!RESERVED_NAMES.has(name)) references.add(name);
		current().push(html ? { type: 'html', name: name as 'children' | 'item' } : { type: 'value', name });
	}
	pushText(source.slice(last), last);

	for (const open of stack) {
		errors.push({
			message: `\`{{${open.inverted ? '^' : '#'}${open.name}}}\` is never closed with \`{{/${open.name}}}\``,
			offset: open.offset,
		});
	}
	if (errors.length > 0) return { errors };

	const rootTag = /^\s*(?:<!--[\s\S]*?-->\s*)*<([A-Za-z][\w-]*)/.exec(source)?.[1]?.toLowerCase() ?? null;
	return { template: { nodes: root, references, usesChildren, usesItems, rootTag } };
}

export type TemplateValue = string | number | boolean | undefined;

export interface TemplateData {
	readonly props: Readonly<Record<string, TemplateValue>>;
	/** Rendered children (HTML). */
	readonly children: string;
	/** Rendered items of the children's list, or null when the children aren't a list. */
	readonly items: readonly string[] | null;
	readonly id: string;
	readonly escape: (text: string) => string;
}

interface Scope {
	readonly item?: string;
	readonly number?: number;
	readonly index?: number;
}

function lookup(name: string, data: TemplateData, scope: Scope): TemplateValue {
	switch (name) {
		case 'children':
			return data.children;
		case 'id':
			return data.id;
		case 'count':
			return data.items?.length ?? 0;
		case 'item':
			return scope.item;
		case 'number':
			return scope.number;
		case 'index':
			return scope.index;
		default:
			return data.props[name];
	}
}

function hasValue(value: TemplateValue): boolean {
	if (typeof value === 'number') return value !== 0;
	return value === true || (typeof value === 'string' && value.trim() !== '');
}

function display(value: TemplateValue): string {
	if (value === undefined || value === false) return '';
	return String(value);
}

function renderNodes(nodes: readonly TemplateNode[], data: TemplateData, scope: Scope): string {
	let out = '';
	for (const node of nodes) {
		if (node.type === 'text') out += node.value;
		else if (node.type === 'value') out += data.escape(display(lookup(node.name, data, scope)));
		else if (node.type === 'html') out += node.name === 'children' ? data.children : (scope.item ?? '');
		else if (node.name === 'items' && !node.inverted) {
			(data.items ?? []).forEach((item, index) => {
				out += renderNodes(node.nodes, data, { item, index, number: index + 1 });
			});
		} else if (node.name === 'items') {
			if (data.items === null) out += renderNodes(node.nodes, data, scope);
		} else {
			const value = lookup(node.name, data, scope);
			const shown = node.equals === null ? hasValue(value) : display(value) === node.equals;
			if (shown !== node.inverted) out += renderNodes(node.nodes, data, scope);
		}
	}
	return out;
}

export function renderTemplate(template: Template, data: TemplateData): string {
	return renderNodes(template.nodes, data, {}).trim();
}
