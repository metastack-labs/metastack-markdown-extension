/** Writes a starter kit for one component, from how a document already uses it. */

export interface ComponentUsage {
	readonly name: string;
	/** Literal props as written; booleans are bare attributes like `open`. */
	readonly props: ReadonlyArray<{ readonly name: string; readonly value: string | number | boolean }>;
	readonly hasChildren: boolean;
}

const PROP_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
const RESERVED = new Set(['children', 'items', 'item', 'number', 'index', 'count', 'id']);

function kebab(name: string): string {
	return name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase();
}

function writeProp({ name, value }: ComponentUsage['props'][number]): string {
	if (value === true) return name;
	if (typeof value === 'number' || value === false) return `${name}={${value}}`;
	if (!/["\n]/.test(value)) return `${name}="${value}"`;
	return `${name}={\`${value.replace(/[`\\]|\$\{/g, (match) => `\\${match}`)}\`}`;
}

export function kitForComponent(usage: ComponentUsage): string {
	const { name } = usage;
	const base = kebab(name);
	const props = usage.props.filter((prop) => PROP_NAME.test(prop.name) && !RESERVED.has(prop.name));
	const [first, ...rest] = props;

	const table = props.length
		? [
				'| Prop | Required | Default | Allowed values |',
				'| --- | --- | --- | --- |',
				...props.map((prop) => `| ${prop.name} | | | |`),
				'',
			]
		: [];
	const template = [
		`<div class="${base}">`,
		...(first ? [`\t<p class="${base}-title">{{${first.name}}}</p>`] : []),
		...rest.map((prop) => `\t<p class="${base}-${kebab(prop.name)}">{{${prop.name}}}</p>`),
		...(usage.hasChildren ? [`\t<div class="${base}-body">{{children}}</div>`] : []),
		'</div>',
	];
	const opening = [`<${name}`, ...props.map(writeProp)].join(' ');
	const example = usage.hasChildren
		? `${opening}>\nThe content between the tags, written in **Markdown**.\n</${name}>`
		: `${opening} />`;

	return [
		'---',
		`kit: ${name}`,
		`description: How <${name}> looks in my documents.`,
		'---',
		'',
		`# ${name}`,
		'',
		`This kit was started from a \`<${name}>\` in one of your documents. Edit the template and styles below in Split view, and the preview updates as you type. Then choose **Install kit** above, and keep the file with **Save a copy**.`,
		'',
		`Templates show props with \`{{name}}\` and the Markdown between the tags with \`{{children}}\`. See the starter kit (Settings → Components → New kit) for lists, conditions and copy buttons.`,
		'',
		`## ${name}`,
		'',
		`Describe what ${name} is for.`,
		'',
		...table,
		'```html',
		...template,
		'```',
		'',
		'```css',
		`.${base} {`,
		'\tmargin: 1.5em 0;',
		'\tpadding: 1rem 1.15rem;',
		'\tborder: 1px solid var(--line);',
		'\tborder-radius: 12px;',
		'\tbackground: var(--surface);',
		'}',
		...(first ? [`.${base}-title {`, '\tmargin: 0 0 0.4rem;', '\tfont-weight: 600;', '}'] : []),
		'```',
		'',
		'```mdx',
		example,
		'```',
		'',
	].join('\n');
}
