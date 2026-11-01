/**
 * Component kits: Markdown files that describe how MDX tags render. A kit is data, never code.
 *
 *   ---
 *   kit: Team notes
 *   description: Optional, one line.
 *   ---
 *   ```css            ← optional styles shared by every component in the kit
 *   ## Tip            ← one section per component, named as it's written in MDX
 *   A sentence describing it.
 *   | Prop | Required | Default | Allowed values |   ← optional; without it, props come from the template
 *   ```html           ← the template (see template.ts)
 *   ```css            ← optional styles
 *   ```mdx            ← optional examples, previewed live while editing the kit
 *
 * Full reference: docs/component-kits.md.
 */
import { Lexer, type Token, type Tokens } from 'marked';
import { splitFrontMatter } from '../markdown/front-matter.ts';
import { compileTemplate, RESERVED_NAMES, type Template } from './template.ts';

export type ChildrenKind = 'none' | 'block' | 'inline' | 'list';

export interface PropSpec {
	readonly type: 'string' | 'boolean';
	readonly required: boolean;
	readonly allowed: readonly string[] | null;
	readonly default: string | null;
}

export interface KitComponent {
	readonly name: string;
	readonly kitId: string;
	readonly description: string;
	readonly template: Template;
	readonly props: Readonly<Record<string, PropSpec>>;
	/** False when the kit has no props table, so any written prop is passed through. */
	readonly declaredProps: boolean;
	readonly children: ChildrenKind;
	readonly examples: readonly string[];
}

export interface Kit {
	readonly id: string;
	readonly name: string;
	readonly description: string;
	/** Shared and per-component CSS, unscoped. Scope it with kit-css.ts before applying it. */
	readonly css: string;
	readonly components: readonly KitComponent[];
}

export interface KitProblem {
	/** 1-based line in the kit file. */
	readonly line: number;
	readonly message: string;
}

export type KitParse =
	| { readonly kit: Kit; readonly problems: readonly [] }
	| { readonly kit: null; readonly problems: readonly KitProblem[] };

export const MAX_KIT_BYTES = 256 * 1024;
export const MAX_KIT_COMPONENTS = 100;
const COMPONENT_NAME = /^[A-Z][A-Za-z0-9]*$/;

/**
 * Things the sanitizer would silently remove from a template, or that would load from the network.
 * Addresses that come from props (`src="{{src}}"`) are document content, like a Markdown image, and are fine.
 */
const TEMPLATE_RULES: ReadonlyArray<{ readonly pattern: RegExp; readonly message: string }> = [
	{ pattern: /<script\b/i, message: 'templates can’t contain scripts; use `data-action` behaviours instead' },
	{ pattern: /<style\b/i, message: 'put styles in a ```css block, not a `<style>` tag' },
	{
		pattern: /<[^>]*\sstyle\s*=/i,
		message: '`style` attributes are removed; give the element a class and style it in a ```css block',
	},
	{
		pattern: /<[^>]*\son[a-z]+\s*=/i,
		message: 'event handlers like `onclick` are removed; use `data-action` behaviours instead',
	},
];
const PROP_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** Elements that sit inside a sentence; a template starting with one renders inline. */
const INLINE_TAGS = new Set([
	'a',
	'abbr',
	'b',
	'bdi',
	'cite',
	'code',
	'data',
	'dfn',
	'em',
	'i',
	'kbd',
	'mark',
	'q',
	's',
	'samp',
	'small',
	'span',
	'strong',
	'sub',
	'sup',
	'time',
	'u',
	'var',
]);

function frontMatterValue(raw: string, key: string): string | null {
	const match = new RegExp(`^${key}:[ \\t]*(.+?)[ \\t]*$`, 'm').exec(raw);
	return match?.[1]?.replace(/^(['"])(.*)\1$/, '$2').trim() || null;
}

/** True when the source declares itself a kit (`kit:` in its front matter). */
export function isKitSource(source: string): boolean {
	const { frontMatter } = splitFrontMatter(source);
	return frontMatter !== null && frontMatterValue(frontMatter.raw, 'kit') !== null;
}

export function kitIdFromName(name: string): string {
	return name
		.toLowerCase()
		.normalize('NFKD')
		.replace(/[^a-z0-9]+/g, '-')
		.replace(/^-+|-+$/g, '')
		.slice(0, 48);
}

function cellText(cell: Tokens.TableCell | undefined): string {
	return (cell?.text ?? '')
		.trim()
		.replace(/^`(.*)`$/, '$1')
		.replace(/^(["'])(.*)\1$/, '$2')
		.trim();
}

function plainText(markdown: string): string {
	return markdown
		.replace(/`([^`]*)`/g, '$1')
		.replace(/(\*\*|__|\*|_)(.*?)\1/g, '$2')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/\s+/g, ' ')
		.trim();
}

interface PropsTable {
	readonly props: Record<string, PropSpec>;
	readonly problems: string[];
}

function readPropsTable(table: Tokens.Table): PropsTable | null {
	const headers = table.header.map((cell) => cellText(cell).toLowerCase());
	const nameColumn = headers.findIndex((header) => header === 'prop' || header === 'props' || header === 'name');
	if (nameColumn < 0) return null;
	const column = (test: (header: string) => boolean) => headers.findIndex(test);
	const requiredColumn = column((header) => header.startsWith('required'));
	const defaultColumn = column((header) => header.startsWith('default'));
	const allowedColumn = column((header) => header.includes('value') || header.includes('option'));
	const typeColumn = column((header) => header === 'type');

	const props: Record<string, PropSpec> = {};
	const problems: string[] = [];
	for (const row of table.rows) {
		const name = cellText(row[nameColumn]);
		if (!name) continue;
		if (!PROP_NAME.test(name)) {
			problems.push(`Prop \`${name}\` needs a name made of letters, digits and _`);
			continue;
		}
		if (RESERVED_NAMES.has(name)) {
			problems.push(`\`${name}\` is reserved in templates, so it can't be a prop name`);
			continue;
		}
		const allowedText = allowedColumn >= 0 ? cellText(row[allowedColumn]) : '';
		const allowed = allowedText
			? allowedText
					.split(/\s*,\s*|\s+or\s+/)
					.map((value) => value.replace(/^[`"']|[`"']$/g, '').trim())
					.filter(Boolean)
			: null;
		const defaultValue = defaultColumn >= 0 ? cellText(row[defaultColumn]) || null : null;
		if (allowed && defaultValue !== null && !allowed.includes(defaultValue)) {
			problems.push(`The default for \`${name}\` ("${defaultValue}") isn't one of its allowed values`);
		}
		props[name] = {
			type: typeColumn >= 0 && /^(flag|bool|boolean)$/i.test(cellText(row[typeColumn])) ? 'boolean' : 'string',
			required: requiredColumn >= 0 && /^(yes|y|true|required|✓|✔|x)$/i.test(cellText(row[requiredColumn])),
			allowed,
			default: defaultValue,
		};
	}
	return { props, problems };
}

interface Section {
	readonly heading: Tokens.Heading | null;
	readonly line: number;
	readonly tokens: Array<{ token: Token; line: number }>;
}

/** Splits the body at level-2 headings; the first section holds what comes before any of them. */
function sections(body: string, firstLine: number): Section[] {
	const tokens = new Lexer({ gfm: true }).lex(body);
	const result: Section[] = [{ heading: null, line: firstLine, tokens: [] }];
	let line = firstLine;
	for (const token of tokens) {
		if (token.type === 'heading' && (token as Tokens.Heading).depth === 2) {
			result.push({ heading: token as Tokens.Heading, line, tokens: [] });
		} else {
			result.at(-1)?.tokens.push({ token, line });
		}
		line += (token.raw.match(/\n/g) ?? []).length;
	}
	return result;
}

/** Parses a kit file. Returns null when the source isn't a kit at all. */
export function parseKit(source: string): KitParse | null {
	const { frontMatter, body } = splitFrontMatter(source);
	const name = frontMatter ? frontMatterValue(frontMatter.raw, 'kit') : null;
	if (!frontMatter || name === null) return null;

	const problems: KitProblem[] = [];
	const problem = (line: number, message: string) => problems.push({ line, message });
	if (new TextEncoder().encode(source).byteLength > MAX_KIT_BYTES)
		return { kit: null, problems: [{ line: 1, message: `The kit is larger than ${MAX_KIT_BYTES / 1024} KB` }] };
	const id = kitIdFromName(name);
	if (!id) problem(2, 'The kit name needs at least one letter or digit');

	const bodyStart = source.length - body.length;
	const firstLine = (source.slice(0, bodyStart).match(/\n/g) ?? []).length + 1;
	const [preamble, ...componentSections] = sections(body, firstLine);
	const cssParts: string[] = [];
	for (const { token } of preamble?.tokens ?? []) {
		if (token.type === 'code' && (token as Tokens.Code).lang?.trim().toLowerCase() === 'css') {
			cssParts.push((token as Tokens.Code).text);
		}
	}

	const components: KitComponent[] = [];
	const seen = new Set<string>();
	if (componentSections.length === 0) {
		problem(firstLine, 'Add a component: a `## ComponentName` heading followed by an ```html template');
	}
	if (componentSections.length > MAX_KIT_COMPONENTS) {
		problem(firstLine, `A kit can have at most ${MAX_KIT_COMPONENTS} components`);
	}

	for (const section of componentSections) {
		const componentName = section.heading?.text.trim() ?? '';
		const at = (message: string, line = section.line) => problem(line, `${componentName || 'Component'}: ${message}`);
		if (!COMPONENT_NAME.test(componentName)) {
			problem(
				section.line,
				`\`## ${componentName}\` needs a name like \`PromptBlock\`: a capital letter, then letters and digits`
			);
			continue;
		}
		if (seen.has(componentName)) {
			at('another section already defines it');
			continue;
		}
		seen.add(componentName);

		let templateToken: { token: Tokens.Code; line: number } | null = null;
		let table: PropsTable | null = null;
		let tableLine = section.line;
		let description = '';
		const examples: string[] = [];
		for (const { token, line } of section.tokens) {
			if (token.type === 'code') {
				const code = token as Tokens.Code;
				const lang = code.lang?.trim().toLowerCase() ?? '';
				if (lang === 'html') {
					if (templateToken) at('has more than one ```html template; keep one', line);
					else templateToken = { token: code, line };
				} else if (lang === 'css') cssParts.push(code.text);
				else if (lang === 'mdx' || lang === 'jsx') examples.push(code.text);
			} else if (token.type === 'table' && !table) {
				table = readPropsTable(token as Tokens.Table);
				tableLine = line;
			} else if (token.type === 'paragraph' && !description) {
				description = plainText((token as Tokens.Paragraph).text);
			}
		}

		if (!templateToken) {
			at('add an ```html template under its heading');
			continue;
		}
		for (const message of table?.problems ?? []) at(message, tableLine);
		const templateText = templateToken.token.text;
		const ruleProblems = TEMPLATE_RULES.flatMap(({ pattern, message }) => {
			const found = pattern.exec(templateText);
			if (!found) return [];
			return [
				{ message, line: templateToken.line + 1 + (templateText.slice(0, found.index).match(/\n/g) ?? []).length },
			];
		});
		for (const { message, line } of ruleProblems) at(message, line);
		if (ruleProblems.length > 0) continue;
		const compiled = compileTemplate(templateText);
		if (compiled.errors) {
			for (const error of compiled.errors) {
				// The template starts on the line after its opening fence.
				const line =
					templateToken.line + 1 + (templateToken.token.text.slice(0, error.offset).match(/\n/g) ?? []).length;
				at(error.message, line);
			}
			continue;
		}
		const { template } = compiled;
		let props: Record<string, PropSpec>;
		if (table) {
			props = table.props;
			for (const reference of template.references) {
				if (!(reference in props))
					at(`the template uses \`{{${reference}}}\`, which isn't in the props table`, templateToken.line);
			}
		} else {
			props = {};
			for (const reference of template.references) {
				props[reference] = { type: 'string', required: false, allowed: null, default: null };
			}
		}
		for (const name of template.resourceProps) {
			if (props[name]?.default !== null && props[name]?.default !== undefined)
				at(`The resource prop \`${name}\` can’t have a default; write its address in the document`, tableLine);
			if (props[name]?.type === 'boolean') at(`The resource prop \`${name}\` must be text, not a flag`, tableLine);
		}

		let children: ChildrenKind = 'none';
		if (template.usesItems) children = 'list';
		else if (template.usesChildren)
			children = template.rootTag && INLINE_TAGS.has(template.rootTag) ? 'inline' : 'block';

		components.push({
			name: componentName,
			kitId: id,
			description,
			template,
			props,
			declaredProps: table !== null,
			children,
			examples,
		});
	}

	if (problems.length > 0) return { kit: null, problems };
	return {
		kit: {
			id,
			name,
			description: frontMatterValue(frontMatter.raw, 'description') ?? '',
			css: cssParts.join('\n\n'),
			components,
		},
		problems: [],
	};
}
