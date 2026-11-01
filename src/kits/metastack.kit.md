---
kit: MetaStack
description: The components MetaStack content uses, as they look in MetaStack.
---

# MetaStack

Ported from MetaStack's production guide blocks (metastack-app `learning-lab/guide-blocks.tsx` and `guide-pages.css`) and the content pipeline's lab and editorial components. Props, copy and spacing match production; colours use this app's theme tokens so light and dark both work.

Styles every component here shares:

```css
.panel {
	min-width: 0;
	margin: 1.75em 0;
	border: 1px solid var(--line);
	border-radius: 14px;
	background: var(--surface);
}
```

## PromptBlock

A prompt the reader copies, with a copy button and a manual fallback.

| Prop | Required | Default | Allowed values |
| --- | --- | --- | --- |
| text | yes | | |
| title | | A prompt to adapt | |

```html
<div class="panel prompt">
	<div class="prompt-heading">
		<p id="{{id}}">{{title}}</p>
		<button type="button" class="prompt-copy" data-action="copy" aria-label="Copy prompt: {{title}}"
			data-copied-text="Prompt copied. Replace the bracketed parts before using it."
			data-failed-text="Copy isn’t available here. The prompt is selected, so you can copy it yourself.">
			<svg class="icon-copy" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/></svg>
			<svg class="icon-check" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
			Copy prompt
		</button>
	</div>
	<pre aria-labelledby="{{id}}" data-copy-source>{{text}}</pre>
	<p class="prompt-status" role="status" data-copy-status>Replace the bracketed parts with your own details.</p>
</div>
```

```css
.prompt {
	padding: 1.25rem;
}
.prompt-heading {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	justify-content: space-between;
	gap: 0.5rem 1rem;
	margin-bottom: 1rem;
}
.prompt-heading > p {
	min-width: 0;
	margin: 0;
	font-size: 0.875rem;
	font-weight: 650;
}
.prompt-copy {
	display: inline-flex;
	flex-shrink: 0;
	align-items: center;
	justify-content: center;
	gap: 0.5rem;
	min-height: 40px;
	padding: 0.5rem 0.75rem;
	border: 1px solid var(--line-strong);
	border-radius: 8px;
	background: var(--surface-raised);
	color: var(--fg);
	font: inherit;
	font-size: 0.75rem;
	font-weight: 650;
	white-space: nowrap;
	cursor: pointer;
}
.prompt-copy:disabled {
	opacity: 0.6;
	cursor: wait;
}
.prompt-copy:focus-visible {
	outline: 2px solid var(--accent);
	outline-offset: 2px;
}
.prompt-copy .icon-check,
.prompt-copy[data-state="copied"] .icon-copy {
	display: none;
}
.prompt-copy[data-state="copied"] .icon-check {
	display: block;
}
.prompt pre {
	margin: 0;
	padding: 0;
	overflow: visible;
	border: 0;
	border-radius: 0;
	background: none;
	font-family: inherit;
	font-size: 0.9375rem;
	line-height: 1.8;
	white-space: pre-wrap;
	overflow-wrap: anywhere;
}
.prompt-status {
	min-height: 2.5em;
	margin: 1rem 0 0;
	color: var(--fg-muted);
	font-size: 0.75rem;
	line-height: 1.6;
}
@media (hover: hover) {
	.prompt-copy:not(:disabled):hover {
		background: var(--surface-hover);
	}
}
@media (prefers-reduced-motion: no-preference) {
	.prompt-copy {
		transition: transform 150ms ease-out;
	}
	.prompt-copy:not(:disabled):active {
		transform: scale(0.97);
	}
}
```

```mdx
<PromptBlock
  title="check the brief landed"
  text={`in three lines: what's your job, what do you never do, and when do you stop for me?`}
/>
```

## Callout

A one-rule beat (rule) or a glossary aside (note).

| Prop | Required | Default | Allowed values |
| --- | --- | --- | --- |
| variant | yes | | rule, note |

```html
<aside class="panel callout" data-variant="{{variant}}">
	<p class="callout-label">{{#variant=rule}}✋ Rule{{/variant}}{{#variant=note}}Note{{/variant}}</p>
	<div class="callout-body">{{children}}</div>
</aside>
```

```css
.callout {
	padding: 1rem 1.15rem 1.15rem;
}
.callout[data-variant="rule"] {
	border-left: 3px solid var(--warning);
	background: var(--warning-soft);
}
.callout[data-variant="note"] {
	border-left: 3px solid var(--line-strong);
}
.callout-label {
	margin: 0 0 0.55rem;
	font-size: 0.8125rem;
	font-weight: 650;
	line-height: 1.4;
}
.callout-body {
	font-size: 0.9375rem;
	line-height: 1.7;
}
.callout-body > * {
	margin: 0;
}
.callout-body > * + * {
	margin-top: 0.65rem;
}
```

```mdx
<Callout variant="rule">
One job per bot. If you're tempted to add a second, make a second bot.
</Callout>
```

## GuideImage

A 16:9 screenshot or illustration with a caption.

| Prop | Required | Default | Allowed values |
| --- | --- | --- | --- |
| src | yes | | |
| alt | yes | | |
| caption | yes | | |

```html
<figure class="guide-image">
	<img src="{{src}}" alt="{{alt}}" width="1200" height="675" loading="lazy">
	<figcaption>{{caption}}</figcaption>
</figure>
```

```css
.guide-image,
.shot-placeholder {
	margin: 2rem 0;
}
.guide-image img {
	display: block;
	width: 100%;
	height: auto;
	aspect-ratio: 1.8;
	object-fit: cover;
	border-radius: 14px;
}
.guide-image figcaption,
.shot-placeholder figcaption {
	margin-top: 0.75rem;
	color: var(--fg-muted);
	font-size: 0.8125rem;
	line-height: 1.7;
}
```

## ShotPlaceholder

Marks where a screenshot goes and says what to capture. Same footprint as a GuideImage, so swapping one in doesn't move the page.

| Prop | Required | Default | Allowed values |
| --- | --- | --- | --- |
| shot | yes | | |
| brief | yes | | |
| alt | yes | | |
| caption | yes | | |

```html
<figure class="shot-placeholder" data-shot="{{shot}}">
	<div class="shot-frame">
		<span class="shot-label">Screenshot {{shot}} · not captured yet</span>
		<span class="shot-brief">{{brief}}</span>
		<span class="shot-alt">Alt text: {{alt}}</span>
	</div>
	<figcaption>{{caption}}</figcaption>
</figure>
```

```css
.shot-frame {
	display: grid;
	align-content: center;
	justify-items: center;
	gap: 0.5rem;
	aspect-ratio: 1.8;
	padding: 1.5rem;
	border: 1px dashed var(--line-strong);
	border-radius: 14px;
	background: var(--surface);
	text-align: center;
}
.shot-frame > span {
	display: block;
	min-width: 0;
	overflow-wrap: anywhere;
}
.shot-label {
	color: var(--fg-muted);
	font-size: 0.75rem;
	font-weight: 600;
	letter-spacing: 0.02em;
	font-variant-numeric: tabular-nums;
}
.shot-brief {
	max-width: 52ch;
	font-size: 0.9375rem;
	line-height: 1.55;
	text-wrap: pretty;
}
.shot-alt {
	max-width: 60ch;
	color: var(--fg-muted);
	font-size: 0.8125rem;
	line-height: 1.5;
	text-wrap: pretty;
}
```

```mdx
<ShotPlaceholder
  shot="V1"
  brief="The new bot's chat, light mode, with the check-in answer visible."
  alt="A bot's chat answering in three lines."
  caption="The check-in answer, matching the brief."
/>
```

## Steps

A numbered procedure inside a chapter. Write the steps as one Markdown list.

```html
{{#count}}
<ol class="steps">
	{{#items}}<li><span class="steps-number" aria-hidden="true"></span><div class="steps-body">{{item}}</div></li>{{/items}}
</ol>
{{/count}}
{{^count}}<div>{{children}}</div>{{/count}}
```

```css
.steps {
	margin: 1.5rem 0;
	padding: 0;
	list-style: none;
	counter-reset: step;
}
.steps > li {
	display: grid;
	grid-template-columns: 2rem minmax(0, 1fr);
	gap: 0.75rem;
	margin: 0;
	padding: 1rem 0;
	border-top: 1px solid var(--line);
}
.steps > li:last-child {
	border-bottom: 1px solid var(--line);
}
.steps-number::before {
	counter-increment: step;
	content: counter(step, decimal-leading-zero);
}
.steps-number {
	padding-top: 0.2rem;
	color: var(--fg-muted);
	font-size: 0.8125rem;
	font-variant-numeric: tabular-nums;
	line-height: 1.6;
}
.steps-body {
	min-width: 0;
}
.steps-body > * {
	margin: 0;
}
.steps-body > * + * {
	margin-top: 0.75rem;
}
```

```mdx
<Steps>
- Open the app and choose **New bot**.
- Paste the brief.
- Send the check-in prompt and compare the answer with your brief.
</Steps>
```

## Checklist

A checklist readers can tick off while they work. Ticks last for the session and never change the document.

| Prop | Required | Default | Allowed values |
| --- | --- | --- | --- |
| title | | Before moving on | |

```html
{{#count}}
<div class="panel checklist" role="group" aria-labelledby="{{id}}">
	<p class="checklist-title" id="{{id}}">{{title}}</p>
	<ul class="checklist-items">
		{{#items}}<li><label><input type="checkbox" data-action="check"><span>{{item}}</span></label></li>{{/items}}
	</ul>
	<p class="checklist-progress" role="status" data-check-progress>0 of {{count}} checked</p>
</div>
{{/count}}
{{^count}}<div class="panel checklist">{{children}}</div>{{/count}}
```

```css
.checklist {
	padding: 1rem 1.15rem 1.15rem;
}
.checklist-title {
	margin: 0 0 0.5rem;
	font-size: 0.8125rem;
	font-weight: 650;
	line-height: 1.4;
}
.checklist-items {
	margin: 0;
	padding: 0;
	list-style: none;
}
.checklist-items > li {
	margin: 0;
}
.checklist-items label {
	display: flex;
	align-items: flex-start;
	gap: 0.75rem;
	min-height: 44px;
	padding: 0.6rem 0;
	font-size: 0.9375rem;
	line-height: 1.6;
	cursor: pointer;
}
.checklist-items > li + li label {
	border-top: 1px solid var(--line);
}
.checklist-items input {
	flex: none;
	width: 18px;
	height: 18px;
	margin: 0.2rem 0 0;
	accent-color: var(--accent);
}
.checklist-items input:focus-visible {
	outline: 2px solid var(--accent);
	outline-offset: 4px;
}
.checklist-items > li[data-checked] span {
	color: var(--fg-muted);
	text-decoration: line-through;
}
.checklist-items span > p {
	margin: 0;
}
.checklist-progress {
	margin: 0.5rem 0 0;
	color: var(--fg-muted);
	font-size: 0.75rem;
	font-variant-numeric: tabular-nums;
}
```

```mdx
<Checklist title="Before you trust it">
- It names its one job
- It lists what it never does
- It says when it stops and asks
</Checklist>
```

## Kbd

A key or shortcut inside a sentence, like ⌘ Space.

```html
<kbd class="kbd">{{children}}</kbd>
```

```css
.kbd {
	display: inline-block;
	min-width: 1.6em;
	padding: 0 0.4em;
	border: 1px solid var(--line);
	border-bottom-width: 2px;
	border-radius: 6px;
	background: var(--surface-raised);
	font-family: inherit;
	font-size: 0.85em;
	font-weight: 600;
	line-height: 1.6;
	text-align: center;
	white-space: nowrap;
}
```

```mdx
Press <Kbd>⌘ Space</Kbd>, type the app name, then press <Kbd>Return</Kbd>.
```

## PullQuote

One line from the piece, set large to break up a long read.

| Prop | Required | Default | Allowed values |
| --- | --- | --- | --- |
| cite | | | |

```html
<figure class="pull-quote">
	<blockquote>{{children}}</blockquote>
	{{#cite}}<figcaption>{{cite}}</figcaption>{{/cite}}
</figure>
```

```css
.pull-quote {
	margin: 2.5rem 0;
	padding: 1.5rem 0;
	border-top: 1px solid var(--line);
	border-bottom: 1px solid var(--line);
}
.pull-quote blockquote {
	margin: 0;
	padding: 0;
	border: 0;
	color: var(--fg);
	font-size: clamp(1.375rem, 2.6vw, 1.75rem);
	font-weight: 600;
	letter-spacing: -0.03em;
	line-height: 1.35;
	text-wrap: balance;
}
.pull-quote blockquote > p {
	margin: 0;
}
.pull-quote figcaption {
	margin-top: 0.75rem;
	color: var(--fg-muted);
	font-size: 0.875rem;
}
```

```mdx
<PullQuote cite="From the field guide">
A brief you've checked two links on is a brief you can act on.
</PullQuote>
```
