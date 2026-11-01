/**
 * Renders MDX component elements with the components installed from kits (src/lib/kits). The
 * built-in MetaStack kit (src/kits/metastack.kit.md) is one of them.
 *
 * Output is plain HTML that goes through the sanitizer like the rest of the document. Each
 * component is wrapped in `.mdx-kit[data-kit]`, which scopes its kit's CSS; interactive parts
 * (copy, check) are wired up by MarkdownView through `data-action`.
 */
import type { ChildrenKind, Kit, KitComponent } from '../kits/kit.ts';
import { renderTemplate, TemplateLimitError, type TemplateValue } from '../kits/template.ts';
import { escapeHtml } from './html.ts';
import type { JsxProp } from './jsx.ts';

export type ComponentRegistry = ReadonlyMap<string, KitComponent>;
export type { ChildrenKind };

export const EMPTY_REGISTRY: ComponentRegistry = new Map();

/** Later kits win when two define the same component. */
export function registryFromKits(kits: readonly Kit[]): ComponentRegistry {
	const registry = new Map<string, KitComponent>();
	for (const kit of kits) {
		for (const component of kit.components) registry.set(component.name, component);
	}
	return registry;
}

export interface RenderedChildren {
	readonly html: string;
	/** Each item of the first list in the children, rendered; null when there is no list. */
	readonly items: readonly string[] | null;
}

export interface RenderContext {
	/** A document-unique id for aria-labelledby and similar. */
	readonly id: (prefix: string) => string;
}

interface ResolvedProps {
	readonly props: Record<string, TemplateValue>;
	/** Reasons the component can't render as written. */
	readonly problems: string[];
}

/** Checks the written props against the component's props table, filling defaults. */
export function resolveProps(component: KitComponent, written: readonly JsxProp[]): ResolvedProps {
	const props: Record<string, TemplateValue> = {};
	const problems: string[] = [];
	const given = new Map(written.map((prop) => [prop.name, prop.value]));
	const specs = component.declaredProps
		? component.props
		: // No props table: every written prop is plain text the template may use.
			Object.fromEntries(
				[...given.keys()]
					.filter((name) => name !== '...')
					.map((name) => [name, { type: 'string' as const, required: false, allowed: null, default: null }])
			);
	for (const [name, spec] of Object.entries(specs)) {
		const value = given.get(name);
		if (!value) {
			if (spec.required) problems.push(`it needs a \`${name}\` prop`);
			else props[name] = spec.type === 'boolean' ? false : (spec.default ?? undefined);
			continue;
		}
		if (value.kind === 'expression') {
			problems.push(`\`${name}\` must be plain text, not code`);
			continue;
		}
		if (spec.type === 'boolean') {
			props[name] = value.value === true || value.value === 'true';
			continue;
		}
		const text = String(value.value);
		if (spec.allowed && !spec.allowed.includes(text)) {
			problems.push(`\`${name}\` must be ${spec.allowed.map((option) => `"${option}"`).join(' or ')}`);
			continue;
		}
		props[name] = text;
	}
	return { props, problems };
}

function describeValue(prop: JsxProp): string {
	if (prop.value.kind === 'expression') return `{${prop.value.source}}`;
	return String(prop.value.value);
}

/** Shown in place of a component that isn't installed, or can't render as written. */
export function renderFallback(
	name: string,
	written: readonly JsxProp[],
	children: RenderedChildren,
	problems: readonly string[],
	inline: boolean
): string {
	const tag = `&lt;${escapeHtml(name)}&gt;`;
	if (inline) {
		const reason = problems.length > 0 ? `${name}: ${problems.join('; ')}` : `${name} isn’t an installed component`;
		return `<span class="mdx-unknown-inline" title="${escapeHtml(reason.replaceAll('`', ''))}">${children.html || tag}</span>`;
	}
	const unknown = problems.length === 0;
	const message = unknown
		? 'isn’t an installed component, so it’s shown as written.'
		: `couldn’t be shown: ${problems.map((problem) => escapeHtml(problem).replace(/`([^`]+)`/g, '<code>$1</code>')).join('; ')}.`;
	const props = written
		.map(
			(prop) =>
				`<div><dt>${escapeHtml(prop.name)}</dt><dd>${escapeHtml(describeValue(prop)).replace(/\n/g, '<br>')}</dd></div>`
		)
		.join('');
	// Offers a kit pre-filled from this exact usage (see kits/starter.ts); MarkdownView opens it for editing.
	const usage = JSON.stringify({
		name,
		props: written.flatMap((prop) =>
			prop.name !== '...' && prop.value.kind === 'literal' ? [{ name: prop.name, value: prop.value.value }] : []
		),
		hasChildren: children.html !== '',
	});
	const create = unknown
		? `<button type="button" class="mdx-unknown-create" data-action="create-component" data-usage="${escapeHtml(usage)}">Create a component for ${tag}</button>`
		: '';
	return [
		`<div class="mdx-unknown" data-component="${escapeHtml(name)}">`,
		`<p class="mdx-unknown-head"><code>${tag}</code> ${message}</p>`,
		props ? `<dl class="mdx-unknown-props">${props}</dl>` : '',
		children.html ? `<div class="mdx-unknown-children">${children.html}</div>` : '',
		create,
		'</div>\n',
	].join('');
}

/** Renders a component element, or the fallback when it can't be. */
export function renderComponent(
	registry: ComponentRegistry,
	name: string,
	written: readonly JsxProp[],
	children: RenderedChildren,
	context: RenderContext,
	inline: boolean
): string {
	const component = registry.get(name);
	if (!component) return renderFallback(name, written, children, [], inline);
	const { props, problems } = resolveProps(component, written);
	if (problems.length > 0) return renderFallback(name, written, children, problems, inline);
	let html: string;
	try {
		html = renderTemplate(component.template, {
			props,
			children: children.html,
			items: children.items,
			id: context.id(component.name.toLowerCase()),
			escape: escapeHtml,
		});
	} catch (error) {
		if (!(error instanceof TemplateLimitError)) throw error;
		return renderFallback(name, written, children, [error.message], inline);
	}
	const tag = inline || component.children === 'inline' ? 'span' : 'div';
	const attributes = `class="mdx-kit" data-kit="${escapeHtml(component.kitId)}" data-component="${escapeHtml(name)}"`;
	return `<${tag} ${attributes}>${html}</${tag}>${tag === 'div' ? '\n' : ''}`;
}
