import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { parseKit } from '../kits/kit.ts';
import { registryFromKits } from './components.ts';
import { dedent, literalFromExpression, readJsxElement, readMdxComment } from './jsx.ts';
import { type RenderOptions, renderMarkdown } from './render.ts';

const builtIn = parseKit(readFileSync(new URL('../../kits/metastack.kit.md', import.meta.url), 'utf8'));
assert.ok(builtIn?.kit, JSON.stringify(builtIn?.problems));
const components = registryFromKits([builtIn.kit]);
const render = (source: string, options: RenderOptions = {}) => renderMarkdown(source, { components, ...options });

const props = (source: string) =>
	Object.fromEntries((readJsxElement(source)?.props ?? []).map((prop) => [prop.name, prop.value]));

describe('readJsxElement', () => {
	test('reads literal props without evaluating anything', () => {
		const source =
			'<PromptBlock title="check &amp; go" text={`line one\nline \\`two\\``} open count={3} label={\'a\\nb\'} />';
		const element = readJsxElement(source);
		assert.equal(element?.name, 'PromptBlock');
		assert.equal(element?.children, null);
		assert.equal(element?.length, source.length);
		assert.deepEqual(props(source), {
			title: { kind: 'literal', value: 'check & go' },
			text: { kind: 'literal', value: 'line one\nline `two`' },
			open: { kind: 'literal', value: true },
			count: { kind: 'literal', value: 3 },
			label: { kind: 'literal', value: 'a\nb' },
		});
	});

	test('keeps code as unevaluated source', () => {
		// biome-ignore lint/suspicious/noTemplateCurlyInString: MDX source text that contains a template expression
		assert.deepEqual(literalFromExpression('`hi ${name}`'), { kind: 'expression', source: '`hi ${name}`' });
		assert.deepEqual(literalFromExpression('alert(1)'), { kind: 'expression', source: 'alert(1)' });
		// biome-ignore lint/suspicious/noTemplateCurlyInString: an escaped `${` stays literal text
		assert.deepEqual(literalFromExpression('`costs \\${5}`'), { kind: 'literal', value: 'costs ${5}' });
		assert.deepEqual(props('<A {...rest} b={{ c: "}" }} />'), {
			'...': { kind: 'expression', source: '...rest' },
			b: { kind: 'expression', source: '{ c: "}" }' },
		});
	});

	test('reads children up to the matching closing tag, skipping nested elements', () => {
		const source = '<Callout variant="note">\nOuter <Callout variant="rule">inner</Callout> text\n</Callout> after';
		const element = readJsxElement(source);
		assert.equal(element?.children, '\nOuter <Callout variant="rule">inner</Callout> text\n');
		assert.equal(source.slice(element?.length), ' after');
	});

	test('rejects lowercase tags, unclosed elements and broken props', () => {
		assert.equal(readJsxElement('<div>x</div>'), null);
		assert.equal(readJsxElement('<Callout variant="note">no end'), null);
		assert.equal(readJsxElement('<PromptBlock text={`never closed />'), null);
		assert.equal(readJsxElement('<A b=c />'), null);
	});

	test('reads MDX comments and dedents children', () => {
		assert.equal(readMdxComment('{/* Shot R1: a } inside */} rest'), '{/* Shot R1: a } inside */}'.length);
		assert.equal(readMdxComment('{ notAComment }'), 0);
		assert.equal(dedent('\n  a\n    b\n\n  c\n'), '\na\n  b\n\nc\n');
	});
});

describe('MDX components', () => {
	test('renders a PromptBlock like production, with the prompt escaped and untouched by Markdown', () => {
		const { html } = render(
			'Open it:\n\n<PromptBlock\n  title="check the brief landed"\n  text={`in three lines: what\'s your job? <b>*not*</b>`}\n/>\n\nAfter.'
		);
		assert.match(
			html,
			/<div class="mdx-kit" data-kit="metastack" data-component="PromptBlock"><div class="panel prompt">/
		);
		assert.match(html, /<p id="mdx-promptblock-1">check the brief landed<\/p>/);
		assert.match(html, /data-action="copy" aria-label="Copy prompt: check the brief landed"/);
		assert.match(html, /data-copy-source>in three lines: what&#39;s your job\? &lt;b&gt;\*not\*&lt;\/b&gt;<\/pre>/);
		assert.match(html, /<p>Open it:<\/p>/);
		assert.match(html, /<p>After\.<\/p>/);
	});

	test('fills defaults and interrupts a paragraph like MDX', () => {
		const { html } = render('Send this:\n<PromptBlock text="hello" />\nThen check.');
		assert.match(html, /<p>Send this:<\/p>/);
		assert.match(html, /<p id="mdx-promptblock-1">A prompt to adapt<\/p>/);
		assert.match(html, /<p>Then check\.<\/p>/);
	});

	test('renders Markdown children, including headings for the outline', () => {
		const { html, toc } = render('<Callout variant="rule">\n  ### Keep it short\n\n  Use **one** job.\n</Callout>');
		assert.match(html, /<aside class="panel callout" data-variant="rule">\s*<p class="callout-label">✋ Rule<\/p>/);
		assert.match(html, /<strong>one<\/strong>/);
		assert.deepEqual(
			toc.map((entry) => entry.text),
			['Keep it short']
		);
	});

	test('renders list components item by item', () => {
		const { html } = render(
			'<Steps>\n- Open the app\n- Click **New**\n</Steps>\n\n<Checklist>\n- one\n- two\n</Checklist>'
		);
		assert.match(
			html,
			/<ol class="steps">\s*<li><span class="steps-number" aria-hidden="true"><\/span><div class="steps-body">Open the app<\/div><\/li>/
		);
		assert.match(html, /Click <strong>New<\/strong>/);
		assert.match(html, /<p class="checklist-title" id="mdx-checklist-2">Before moving on<\/p>/);
		assert.match(html, /aria-labelledby="mdx-checklist-2"/);
		assert.match(html, /<input type="checkbox" data-action="check">/);
		assert.match(html, /0 of 2 checked/);
	});

	test('renders inline components inside a sentence', () => {
		const { html } = render('Press <Kbd>⌘ Space</Kbd> to start.');
		assert.equal(
			html,
			'<p>Press <span class="mdx-kit" data-kit="metastack" data-component="Kbd"><kbd class="kbd">⌘ Space</kbd></span> to start.</p>\n'
		);
	});

	test('shows unknown components and invalid props instead of dropping them', () => {
		const unknown = render('<Tabs active="2" open>\nBody text\n</Tabs>').html;
		assert.match(unknown, /<code>&lt;Tabs&gt;<\/code> isn’t an installed component/);
		assert.match(unknown, /<dt>active<\/dt><dd>2<\/dd>/);
		assert.match(unknown, /<p>Body text<\/p>/);
		assert.match(
			unknown,
			/data-action="create-component" data-usage="\{&quot;name&quot;:&quot;Tabs&quot;,&quot;props&quot;:\[\{&quot;name&quot;:&quot;active&quot;,&quot;value&quot;:&quot;2&quot;\},\{&quot;name&quot;:&quot;open&quot;,&quot;value&quot;:true\}\],&quot;hasChildren&quot;:true\}"/
		);

		const missing = render('<PromptBlock title="x" />').html;
		assert.match(missing, /couldn’t be shown: it needs a <code>text<\/code> prop/);
		assert.doesNotMatch(missing, /create-component/);
		const code = render('<PromptBlock text={prompt} />').html;
		assert.match(code, /<code>text<\/code> must be plain text, not code/);
		const variant = render('<Callout variant="tip">x</Callout>').html;
		assert.match(variant, /<code>variant<\/code> must be &quot;rule&quot; or &quot;note&quot;/);
	});

	test('leaves code, ALL-CAPS HTML and stray angle brackets alone in plain Markdown', () => {
		assert.match(render('```mdx\n<PromptBlock text="x" />\n```').html, /&lt;PromptBlock/);
		assert.match(render('Use `<Callout>` here.').html, /<code>&lt;Callout&gt;<\/code>/);
		assert.equal(render('Some <B>bold</B> text.').html, '<p>Some <B>bold</B> text.</p>\n');
		assert.equal(render('A List<String> type.').html, '<p>A List<String> type.</p>\n');
	});

	test('hides MDX comments and ESM only in .mdx documents', () => {
		const source =
			"import { X } from './x.js'\nexport const meta = { a: 1 }\n\n# Title\n\n{/* Shot R1: capture this */}\n\nText {/* note */} here.";
		const mdx = render(source, { mdx: true }).html;
		assert.doesNotMatch(mdx, /import|export|Shot R1|note/);
		assert.match(mdx, /<p>Text {2}here\.<\/p>/);
		const markdown = render(source).html;
		assert.match(markdown, /import \{ X \}/);
		assert.match(markdown, /Shot R1/);
	});

	test('reads every capitalised tag as a component in MDX', () => {
		assert.match(render('<B>bold</B>', { mdx: true }).html, /mdx-unknown/);
	});

	test('without kits, every component shows as written', () => {
		assert.match(renderMarkdown('<PromptBlock text="x" />').html, /isn’t an installed component/);
	});

	test('maps GuideImage and ShotPlaceholder to the same footprint', () => {
		const image = render('<GuideImage src="/media/guides/a/v1.png" alt="A brief" caption="The brief." />').html;
		assert.match(image, /<img src="\/media\/guides\/a\/v1.png" alt="A brief" width="1200" height="675"/);
		const shot = render('<ShotPlaceholder shot="V1" brief="The app" alt="Alt" caption="Cap" />').html;
		assert.match(shot, /Screenshot V1 · not captured yet/);
		assert.match(shot, /<figcaption>Cap<\/figcaption>/);
	});

	test('previews ```mdx examples live in kit documents only', () => {
		const source = 'Example:\n\n```mdx\n<Kbd>K</Kbd>\n```';
		const kitDocument = render(source, { examples: true }).html;
		assert.match(
			kitDocument,
			/<figure class="kit-example"><figcaption>Preview<\/figcaption><div class="kit-example-preview"><span class="mdx-kit" data-kit="metastack" data-component="Kbd"><kbd class="kbd">K<\/kbd>/
		);
		assert.match(kitDocument, /<code class="hljs">&lt;Kbd&gt;K&lt;\/Kbd&gt;<\/code>/);
		assert.doesNotMatch(render(source).html, /kit-example/);
		const ids = render('```mdx\n<PromptBlock text="a" />\n```\n\n<PromptBlock text="b" />', { examples: true }).html;
		assert.match(ids, /id="mdx-example1-promptblock-1"/);
		assert.match(ids, /id="mdx-promptblock-1"/);
	});
});
