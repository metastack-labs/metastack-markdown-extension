import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { registryFromKits } from '../markdown/components.ts';
import { escapeHtml } from '../markdown/html.ts';
import { renderMarkdown } from '../markdown/render.ts';
import { isKitSource, type Kit, MAX_KIT_BYTES, parseKit } from './kit.ts';
import { type CssRuleLike, isSafeCssValue, kitScope, scopeRules } from './kit-css.ts';
import { kitForComponent } from './starter.ts';
import {
	createKitWriter,
	installKit,
	KITS_KEY,
	MAX_INSTALLED_BYTES,
	normaliseStoredKits,
	removeKit,
	setKitEnabled,
} from './store.ts';
import {
	compileTemplate,
	MAX_RENDER_CHARS,
	MAX_RENDER_STEPS,
	MAX_TEMPLATE_DEPTH,
	renderTemplate,
	type Template,
	type TemplateData,
	TemplateLimitError,
} from './template.ts';

const kitFile = (name: string) => readFileSync(new URL(`../../kits/${name}`, import.meta.url), 'utf8');

function compile(source: string): Template {
	const result = compileTemplate(source);
	assert.ok(result.template, JSON.stringify(result.errors));
	return result.template;
}

function fill(source: string, data: Partial<TemplateData> = {}): string {
	return renderTemplate(compile(source), {
		props: {},
		children: '',
		items: null,
		id: 'x-1',
		escape: escapeHtml,
		...data,
	});
}

function errorsOf(source: string): string[] {
	return (compileTemplate(source).errors ?? []).map((error) => error.message);
}

function mustParse(source: string): Kit {
	const parsed = parseKit(source);
	assert.ok(parsed?.kit, JSON.stringify(parsed?.problems));
	return parsed.kit;
}

describe('templates', () => {
	test('fill props escaped, and children and items as HTML', () => {
		assert.equal(
			fill('<p title="{{title}}">{{title}}</p>', { props: { title: '"a" <b>' } }),
			'<p title="&quot;a&quot; &lt;b&gt;">&quot;a&quot; &lt;b&gt;</p>'
		);
		assert.equal(fill('<div>{{children}}</div>', { children: '<p>hi</p>' }), '<div><p>hi</p></div>');
		assert.equal(
			fill('<ol>{{#items}}<li data-n="{{number}}" data-i="{{index}}">{{item}}</li>{{/items}}</ol> {{count}}', {
				items: ['<b>a</b>', 'b'],
			}),
			'<ol><li data-n="1" data-i="0"><b>a</b></li><li data-n="2" data-i="1">b</li></ol> 2'
		);
	});

	test('sections test values, equality and whether there is a list', () => {
		const template =
			'{{#title}}<h3>{{title}}</h3>{{/title}}{{^title}}untitled{{/title}}{{#tone=warning}}!{{/tone}}{{^tone=warning}}.{{/tone}}';
		assert.equal(fill(template, { props: { title: 'Hi', tone: 'warning' } }), '<h3>Hi</h3>!');
		assert.equal(fill(template, { props: { title: '  ', tone: 'info' } }), 'untitled.');
		assert.equal(fill('{{#items}}x{{/items}}{{^items}}{{children}}{{/items}}', { children: 'kids' }), 'kids');
		assert.equal(fill('{{#open}}open{{/open}}{{! a comment }}', { props: { open: true } }), 'open');
	});

	test('report mistakes with what to do instead', () => {
		assert.match(errorsOf('<div class={{tone}}>')[0] ?? '', /inside quotes/);
		assert.match(errorsOf('<div title="{{children}}">')[0] ?? '', /only go between tags/);
		assert.match(errorsOf('{{item}}')[0] ?? '', /only works inside/);
		assert.match(errorsOf('{{#a}}x')[0] ?? '', /never closed/);
		assert.match(errorsOf('{{#a}}x{{/b}}')[0] ?? '', /closes `{{#a}}`/);
		assert.match(errorsOf('<p>{{ title </p>')[0] ?? '', /never closed with `}}`/);
		assert.match(errorsOf('{{a b}}')[0] ?? '', /isn't a valid tag/);
	});

	test('know what they reference and how they start', () => {
		const template = compile('\n<kbd>{{label}} {{#open}}{{children}}{{/open}}</kbd>');
		assert.deepEqual([...template.references], ['label', 'open']);
		assert.equal(template.usesChildren, true);
		assert.equal(template.rootTag, 'kbd');
	});

	test('bounds section nesting, list expansion, work and output', () => {
		assert.match(errorsOf(`${'{{#items}}'.repeat(12)}x${'{{/items}}'.repeat(12)}`).join(' '), /can’t repeat inside/);
		assert.match(
			errorsOf(`${'{{#open}}'.repeat(MAX_TEMPLATE_DEPTH + 1)}x${'{{/open}}'.repeat(MAX_TEMPLATE_DEPTH + 1)}`).join(' '),
			/nest at most/
		);
		assert.throws(
			() => fill('{{#items}}{{/items}}', { items: Array(MAX_RENDER_STEPS + 1).fill('') }),
			TemplateLimitError
		);
		assert.throws(() => fill('{{text}}', { props: { text: 'x'.repeat(MAX_RENDER_CHARS + 1) } }), TemplateLimitError);
	});
});

describe('kits', () => {
	test('the built-in MetaStack kit and the starter kit are valid', () => {
		const metastack = mustParse(kitFile('metastack.kit.md'));
		assert.equal(metastack.id, 'metastack');
		assert.deepEqual(
			metastack.components.map((component) => `${component.name}:${component.children}`),
			[
				'PromptBlock:none',
				'Callout:block',
				'GuideImage:none',
				'ShotPlaceholder:none',
				'Steps:list',
				'Checklist:list',
				'Kbd:inline',
				'PullQuote:block',
			]
		);
		const starter = mustParse(kitFile('starter.kit.md'));
		assert.deepEqual(
			starter.components.map((component) => component.name),
			['Tip', 'CopyText', 'Timeline']
		);
		assert.match(starter.css, /\.card \{/);
	});

	test('every example in the shipped kits renders without a fallback', () => {
		for (const file of ['metastack.kit.md', 'starter.kit.md']) {
			const kit = mustParse(kitFile(file));
			const components = registryFromKits([kit]);
			for (const component of kit.components) {
				for (const example of component.examples) {
					const { html } = renderMarkdown(example, { mdx: true, components });
					assert.doesNotMatch(html, /mdx-unknown/, `${file} ${component.name}: ${html}`);
					assert.match(html, new RegExp(`data-component="${component.name}"`));
				}
			}
		}
	});

	test('reads the props table: required, defaults, allowed values and flags', () => {
		const kit = mustParse(
			'---\nkit: Notes\n---\n\n## Note\n\n| Prop | Required | Default | Allowed values | Type |\n| --- | --- | --- | --- | --- |\n| tone | | info | info, warning | |\n| title | yes | | | |\n| open | | | | flag |\n\n```html\n<p data-tone="{{tone}}">{{title}}{{#open}}!{{/open}}</p>\n```'
		);
		assert.deepEqual(kit.components[0]?.props, {
			tone: { type: 'string', required: false, allowed: ['info', 'warning'], default: 'info' },
			title: { type: 'string', required: true, allowed: null, default: null },
			open: { type: 'boolean', required: false, allowed: null, default: null },
		});
		const components = registryFromKits([kit]);
		assert.match(renderMarkdown('<Note title="Hi" open />', { components }).html, /<p data-tone="info">Hi!<\/p>/);
		assert.match(
			renderMarkdown('<Note title="Hi" tone="loud" />', { components }).html,
			/must be &quot;info&quot; or &quot;warning&quot;/
		);
	});

	test('infer props from the template when there is no table', () => {
		const kit = mustParse('---\nkit: Loose\n---\n## Badge\n```html\n<span class="badge">{{label}}</span>\n```');
		assert.equal(kit.components[0]?.declaredProps, false);
		const html = renderMarkdown('A <Badge label="new" other="x" /> one.', { components: registryFromKits([kit]) }).html;
		assert.match(html, /<span class="badge">new<\/span>/);
	});

	test('point at the line of each problem', () => {
		const source = [
			'---',
			'kit: Broken',
			'---',
			'',
			'## lowercase',
			'',
			'```html',
			'<p></p>',
			'```',
			'',
			'## Card',
			'',
			'| Prop | Default | Allowed values |',
			'| --- | --- | --- |',
			'| size | huge | small, large |',
			'',
			'```html',
			'<div>',
			'  <p class={{size}}>{{size}}</p>',
			'</div>',
			'```',
			'',
			'## Empty',
			'',
			'Nothing here.',
		].join('\n');
		const parsed = parseKit(source);
		assert.equal(parsed?.kit, null);
		assert.deepEqual(parsed?.problems, [
			{ line: 5, message: '`## lowercase` needs a name like `PromptBlock`: a capital letter, then letters and digits' },
			{ line: 13, message: 'Card: The default for `size` ("huge") isn\'t one of its allowed values' },
			{ line: 19, message: 'Card: Put `{{size}}` inside quotes, like `attribute="{{size}}"`' },
			{ line: 23, message: 'Empty: add an ```html template under its heading' },
		]);
	});

	test('refuse templates that would be stripped or load from the internet', () => {
		const template = (html: string) =>
			parseKit(`---\nkit: T\n---\n## Box\n\`\`\`html\n${html}\n\`\`\``)?.problems.map((problem) => problem.message) ??
			[];
		assert.match(template('<img src="https://tracker.test/p.gif">')[0] ?? '', /can’t load from the internet/);
		assert.match(template('<svg><image href="//x.test/a.png"/></svg>')[0] ?? '', /can’t load from the internet/);
		assert.match(template('<p style="color:red">x</p>')[0] ?? '', /`style` attributes are removed/);
		assert.match(template('<button onclick="go()">x</button>')[0] ?? '', /event handlers/);
		assert.match(template('<script>x()</script>')[0] ?? '', /can’t contain scripts/);
		assert.deepEqual(template('<img src="{{src}}" alt=""><a href="https://example.test">link</a>'), []);
		assert.deepEqual(template('<p>Run it once = done, data = //here</p>'), []);
	});

	test('only files with `kit:` in their front matter are kits', () => {
		assert.equal(parseKit('# Just a document'), null);
		assert.equal(parseKit('---\ntitle: Notes\n---\n# Notes'), null);
		assert.equal(isKitSource('---\nkit: Mine\n---\n'), true);
		assert.match(parseKit('---\nkit: Mine\n---\n# Nothing yet')?.problems[0]?.message ?? '', /Add a component/);
	});

	test('resource addresses must be exactly one document prop, with no default or generated markup', () => {
		const source = (html: string, table = '') =>
			`---\nkit: Private\n---\n## PromptBlock\n${table}\n\`\`\`html\n${html}\n\`\`\``;
		for (const html of [
			'<img src="https:&#47;&#47;example.test/pixel?text={{text}}">',
			'<img src="{{host}}{{text}}">',
			'<img src="{{host}}?text={{text}}">',
			'<img src="{{#text}}https://example.test/{{text}}{{/text}}">',
			'<img s{{! split}}rc="https://example.test/">',
			'<{{! split}}img src="https://example.test/">',
			'<img/src="https://example.test/">',
			'<img src="{{src}}" src="https://example.test/">',
			'<svg><image href="https:&sol;&sol;example.test/{{text}}"></image></svg>',
			'<svg><path fill="u&#114;l(https://example.test/{{text}})"></path></svg>',
			'<!-- {{text}} --><img src="https://example.test/">',
			'<!--><img src="https:&#47;&#47;example.test/{{text}}">-->',
			'<!---><img src="https:&#47;&#47;example.test/{{text}}">-->',
			'<svg><animateColor attributeName="href" values="https://example.test/{{text}}"></animateColor></svg>',
			'<img src="{{id}}">',
		])
			assert.equal(parseKit(source(html))?.kit, null, html);
		const defaults = '| Prop | Default |\n| --- | --- |\n| src | https://example.test/ |';
		assert.match(parseKit(source('<img src="{{src}}">', defaults))?.problems[0]?.message ?? '', /can’t have a default/);
		const composedDefaults = `${defaults}\n| text | private |`;
		assert.equal(parseKit(source('<img src="{{src}}{{text}}">', composedDefaults))?.kit, null);
		const kit = mustParse(source('<img src="{{src}}" alt="{{text}}">'));
		const html = renderMarkdown('<PromptBlock src="https://example.test/user-chosen.png" text="private" />', {
			components: registryFromKits([kit]),
		}).html;
		assert.match(html, /src="https:\/\/example.test\/user-chosen.png" alt="private"/);
		const guide = renderMarkdown('<GuideImage src="https://example.test/guide.png" alt="Guide" caption="Caption" />', {
			components: registryFromKits([mustParse(kitFile('metastack.kit.md'))]),
		}).html;
		assert.match(guide, /src="https:\/\/example.test\/guide.png"/);
	});

	test('SVG presentation attributes cannot introduce remote images through CSS functions', () => {
		const source = (mask: string) =>
			`---\nkit: Masks\n---\n## Box\n\`\`\`html\n<svg><rect width="10" height="10" mask="${mask}"></rect></svg>\n\`\`\``;
		for (const value of [
			"image-set('https://example.test/pixel' 1x)",
			"-webkit-image-set('https://example.test/pixel' 1x)",
			"cross-fade(url('https://example.test/pixel'), none, 50%)",
			"url('data:image/svg+xml,test')",
		]) {
			assert.equal(parseKit(source(value))?.kit, null, value);
		}
		assert.ok(parseKit(source('url(#local-mask)'))?.kit);
		assert.ok(parseKit(source('none'))?.kit);
	});

	test('reports bounded rendering failures without losing the rest of the document', () => {
		const kit = mustParse('---\nkit: Bounded\n---\n## Box\n```html\n<div>{{text}}</div>\n```');
		const html = renderMarkdown(`<Box text="${'x'.repeat(MAX_RENDER_CHARS + 1)}" />\n\nAfter the component.`, {
			components: registryFromKits([kit]),
		}).html;
		assert.match(html, /too large to render/);
		assert.match(html, /After the component/);
	});
});

describe('starter kit for an unknown component', () => {
	test('round-trips the usage into a kit that renders it', () => {
		const source = kitForComponent({
			name: 'StatusCard',
			props: [
				{ name: 'title', value: 'Ready "now"' },
				{ name: 'state', value: 'ok' },
				{ name: 'open', value: true },
				{ name: 'aria-label', value: 'skipped' },
			],
			hasChildren: true,
		});
		const kit = mustParse(source);
		assert.equal(kit.id, 'statuscard');
		const component = kit.components[0];
		assert.deepEqual(Object.keys(component?.props ?? {}), ['title', 'state', 'open']);
		assert.equal(
			component?.examples[0],
			'<StatusCard title={`Ready "now"`} state="ok" open>\nThe content between the tags, written in **Markdown**.\n</StatusCard>'
		);
		const html = renderMarkdown(component?.examples[0] ?? '', { mdx: true, components: registryFromKits([kit]) }).html;
		assert.match(html, /<p class="status-card-title">Ready &quot;now&quot;<\/p>/);
		assert.match(html, /<div class="status-card-body"><p>The content between the tags/);
	});
});

describe('kit CSS', () => {
	const rule = (selectorText: string, values: Record<string, string>): CssRuleLike => ({
		cssText: `${selectorText} { ${Object.entries(values)
			.map(([name, value]) => `${name}: ${value};`)
			.join(' ')} }`,
		selectorText,
		style: {
			length: Object.keys(values).length,
			item: (index) => Object.keys(values)[index] ?? '',
			getPropertyValue: (name) => values[name] ?? '',
			getPropertyPriority: () => '',
		},
	});

	test('scopes every selector to the kit and keeps grouping rules', () => {
		const scope = kitScope('notes');
		const css = scopeRules(
			[
				rule('.tip, .tip > p:is(.a, .b)', { color: 'var(--fg)', margin: '0px' }),
				{
					cssText: '@media (min-width: 40em) { .tip { padding: 1rem; } }',
					cssRules: [rule('.tip', { padding: '1rem' })],
				},
				{ cssText: '@font-face { font-family: X; src: url(https://x.test/f.woff2); }' },
				{ cssText: '@keyframes spin { }', cssRules: [] },
				{ ...rule(':first', { margin: '0' }), cssText: '@page :first { margin: 0; }' },
			],
			scope
		);
		assert.equal(
			css,
			[
				'.markdown-body [data-kit="notes"] .tip, .markdown-body [data-kit="notes"] .tip > p:is(.a, .b) { color: var(--fg); margin: 0px; }',
				'@media (min-width: 40em) {\n.markdown-body [data-kit="notes"] .tip { padding: 1rem; }\n}',
			].join('\n')
		);
	});

	test('drops declarations that would load anything but data: URLs', () => {
		const css = scopeRules(
			[
				rule('.x', {
					background: 'url("https://tracker.test/p.gif")',
					color: 'red',
					'--icon': 'url("data:image/svg+xml,%3Csvg%3E")',
					mask: 'image-set("https://x.test/a.png" 1x)',
					content: '"a;b"',
					'border-image': 'url(//x.test/b.png) 30',
				}),
			],
			kitScope('k')
		);
		assert.equal(
			css,
			'.markdown-body [data-kit="k"] .x { color: red; --icon: url("data:image/svg+xml,%3Csvg%3E"); content: "a;b"; }'
		);
		assert.equal(isSafeCssValue('linear-gradient(red, blue)'), true);
		assert.equal(isSafeCssValue('-moz-element(#app)'), false);
		assert.equal(isSafeCssValue("url( 'https://x.test' )"), false);
	});

	test('drops whole custom declarations with blocks, escapes or comments', () => {
		const css = scopeRules(
			[
				rule('.x', {
					'--breakout': 'url("https://blocked.test/") { ; } body { color:red; }',
					'--escaped-url': String.raw`u\72l("https://example.test/")`,
					'--escaped-image-set': String.raw`image\2d set("https://example.test/" 1x)`,
					'--commented': 'image-set/**/("https://example.test/" 1x)',
					color: 'red',
				}),
			],
			kitScope('k')
		);
		assert.equal(css, '.markdown-body [data-kit="k"] .x { color: red; }');
		assert.equal(isSafeCssValue(String.raw`u\72l("https://example.test/")`), false);
		assert.equal(isSafeCssValue(String.raw`\69mage-set("https://example.test/" 1x)`), false);
	});
});

describe('installed kits', () => {
	const kitSource = (name: string, tag = 'p') =>
		`---\nkit: ${name}\n---\n## Box\n\`\`\`html\n<${tag}>{{children}}</${tag}>\n\`\`\``;

	test('install, replace by name, toggle and remove', () => {
		let stored = normaliseStoredKits(undefined);
		const first = installKit(stored, kitSource('Team notes'), 10);
		assert.ok(first.stored);
		assert.equal(first.replaced, false);
		stored = first.stored;
		const update = installKit(stored, kitSource('Team notes', 'div'), 20);
		assert.ok(update.stored);
		assert.equal(update.replaced, true);
		assert.equal(update.stored.kits.length, 1);
		assert.equal(update.stored.kits[0]?.installedAt, 10);
		stored = setKitEnabled(update.stored, { id: 'team-notes', builtIn: false }, false);
		assert.equal(stored.kits[0]?.enabled, false);
		assert.equal(setKitEnabled(stored, { id: 'metastack', builtIn: true }, false).builtInEnabled, false);
		assert.deepEqual(removeKit(stored, 'team-notes').kits, []);
	});

	test("refuse files that aren't valid kits, with the reasons", () => {
		const stored = normaliseStoredKits(undefined);
		assert.match(installKit(stored, '# Notes', 1).problems?.[0]?.message ?? '', /isn’t a component kit/);
		assert.match(installKit(stored, '---\nkit: X\n---\n## Box\n', 1).problems?.[0]?.message ?? '', /html template/);
	});

	test('survive damaged storage', () => {
		assert.deepEqual(
			normaliseStoredKits({
				builtInEnabled: false,
				kits: [{ id: 'a', source: 's' }, { id: 'a', source: 't' }, 'junk', { id: 3 }],
			}),
			{
				builtInEnabled: false,
				kits: [{ id: 'a', source: 's', enabled: true, installedAt: 0 }],
			}
		);
	});

	test('targets the built-in and installed MetaStack switches independently', () => {
		const installed = installKit(normaliseStoredKits(undefined), kitSource('MetaStack'), 1);
		assert.ok(installed.stored);
		const builtInOff = setKitEnabled(installed.stored, { id: 'metastack', builtIn: true }, false);
		assert.equal(builtInOff.builtInEnabled, false);
		assert.equal(builtInOff.kits[0]?.enabled, true);
		const copyOff = setKitEnabled(installed.stored, { id: 'metastack', builtIn: false }, false);
		assert.equal(copyOff.builtInEnabled, true);
		assert.equal(copyOff.kits[0]?.enabled, false);
	});

	test('limits UTF-8 kit files and serialized storage, including JSON escaping', () => {
		const unicode = `${kitSource('Unicode')}\n${'界'.repeat(MAX_KIT_BYTES / 3)}`;
		assert.ok(unicode.length < MAX_KIT_BYTES);
		assert.match(parseKit(unicode)?.problems[0]?.message ?? '', /larger than 256 KB/);
		let stored = normaliseStoredKits(undefined);
		for (let index = 0; index < 16; index += 1) {
			const result = installKit(stored, `${kitSource(`Escapes ${index}`)}\n${'\\'.repeat(140_000)}`, index);
			if (!result.stored) {
				assert.ok(index < 16);
				assert.match(result.problems[0]?.message ?? '', /4 MB/);
				assert.ok(new TextEncoder().encode(JSON.stringify({ [KITS_KEY]: stored })).byteLength <= MAX_INSTALLED_BYTES);
				return;
			}
			stored = result.stored;
		}
		assert.fail('JSON-escaped kit contents must count toward the storage byte limit');
	});

	test('publishes only durable writes, preserves failures and serializes queued mutations', async () => {
		let current = normaliseStoredKits(undefined);
		let rejectWrite = true;
		let finishWrite: (() => void) | undefined;
		const writer = createKitWriter(
			() => current,
			async () => {
				if (rejectWrite) throw new Error('quota exceeded');
				await new Promise<void>((resolve) => {
					finishWrite = resolve;
				});
			},
			(next) => {
				current = next;
			}
		);
		const target = { id: 'metastack', builtIn: true };
		await assert.rejects(
			writer((state) => ({ next: setKitEnabled(state, target, false), result: 'saved' })),
			/quota exceeded/
		);
		assert.equal(current.builtInEnabled, true);
		rejectWrite = false;
		const first = writer((state) => ({ next: setKitEnabled(state, target, false), result: 'first' }));
		const second = writer((state) => {
			assert.equal(state.builtInEnabled, false, 'queued writes must see the last confirmed state');
			return { next: setKitEnabled(state, target, true), result: 'second' };
		});
		await Promise.resolve();
		assert.equal(current.builtInEnabled, true, 'pending writes must not change visible state');
		finishWrite?.();
		assert.equal(await first, 'first');
		await Promise.resolve();
		assert.equal(current.builtInEnabled, false);
		finishWrite?.();
		assert.equal(await second, 'second');
		assert.equal(current.builtInEnabled, true);
	});

	test('failed install and remove writes leave the previously installed kit intact', async () => {
		const initial = installKit(normaliseStoredKits(undefined), kitSource('Saved'), 1);
		assert.ok(initial.stored);
		const current = initial.stored;
		const writer = createKitWriter(
			() => current,
			async () => {
				throw new Error('storage unavailable');
			},
			() => assert.fail('failed writes must not publish')
		);
		await assert.rejects(
			writer((state) => {
				const added = installKit(state, kitSource('New'), 2);
				assert.ok(added.stored);
				return { next: added.stored, result: added.kit };
			}),
			/storage unavailable/
		);
		await assert.rejects(
			writer((state) => ({ next: removeKit(state, 'saved'), result: null })),
			/storage unavailable/
		);
		assert.deepEqual(
			current.kits.map((kit) => kit.id),
			['saved']
		);
	});
});
