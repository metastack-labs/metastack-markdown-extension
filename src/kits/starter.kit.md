---
kit: My components
description: Components for my documents.
---

# My components

A component kit tells MetaStack Markdown how to show MDX tags like `<Tip>` in your documents. Edit this file in Split view: the previews below update as you type. When you're happy, choose **Install kit** above, and save the file somewhere safe with **Save a copy**.

How it works:

- Each `##` heading is a component, named exactly as you write it in MDX.
- The `html` block is its template. `{{title}}` shows a prop, `{{children}}` shows the Markdown between the tags, and `{{#tone=warning}}…{{/tone}}` shows something only when a prop has that value.
- The `css` block styles it. Styles only reach your components, so plain class names are fine. Use the theme colours (`var(--fg)`, `var(--fg-muted)`, `var(--line)`, `var(--surface)`, `var(--accent)`, `var(--warning-soft)`) so light and dark both work.
- The props table is optional. It sets defaults, marks props as required, and limits the values a prop accepts.
- The `mdx` blocks are examples. They're previewed here and nowhere else.

Styles every component in this kit shares:

```css
.card {
	margin: 1.5em 0;
	padding: 1rem 1.15rem;
	border: 1px solid var(--line);
	border-radius: 12px;
	background: var(--surface);
}
```

## Tip

A highlighted tip, with an optional title and tone.

| Prop | Required | Default | Allowed values |
| --- | --- | --- | --- |
| title | | Tip | |
| tone | | info | info, warning |

```html
<aside class="card tip" data-tone="{{tone}}">
	<p class="tip-title">{{#tone=warning}}⚠️ {{/tone}}{{title}}</p>
	<div class="tip-body">{{children}}</div>
</aside>
```

```css
.tip[data-tone="warning"] {
	border-color: var(--warning);
	background: var(--warning-soft);
}
.tip-title {
	margin: 0 0 0.4rem;
	font-size: 0.875rem;
	font-weight: 600;
}
.tip-body > :last-child {
	margin-bottom: 0;
}
```

```mdx
<Tip title="Before you start">
Back up the folder first. **Everything else** can be undone.
</Tip>

<Tip tone="warning" title="Careful">This one can't be undone.</Tip>
```

## CopyText

Text the reader can copy with one click. `data-action="copy"` on a button copies the element marked `data-copy-source`, and `data-copy-status` shows the result.

| Prop | Required | Default | Allowed values |
| --- | --- | --- | --- |
| text | yes | | |
| label | | Copy | |

```html
<div class="card copy-text">
	<code data-copy-source>{{text}}</code>
	<button type="button" data-action="copy" data-copied-text="Copied." data-failed-text="Select the text to copy it.">{{label}}</button>
	<span class="copy-status" role="status" data-copy-status></span>
</div>
```

```css
.copy-text {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 0.75rem;
}
.copy-text code {
	min-width: 0;
	flex: 1;
	overflow-wrap: anywhere;
}
.copy-text button {
	padding: 0.35rem 0.7rem;
	border: 1px solid var(--line-strong);
	border-radius: 8px;
	background: var(--surface-raised);
	color: var(--fg);
	font: inherit;
	font-size: 0.8125rem;
	cursor: pointer;
}
.copy-status {
	color: var(--fg-muted);
	font-size: 0.75rem;
}
```

```mdx
<CopyText text="npm install --save-dev my-package" />
```

## Timeline

Turns a Markdown list into a timeline. `{{#items}}…{{/items}}` repeats for each list item, with `{{item}}` and `{{number}}` inside.

```html
<ol class="timeline">
	{{#items}}<li><span class="timeline-number">{{number}}</span><div>{{item}}</div></li>{{/items}}
</ol>
```

```css
.timeline {
	margin: 1.5em 0;
	padding: 0;
	list-style: none;
	border-left: 2px solid var(--line);
}
.timeline > li {
	display: flex;
	gap: 0.75rem;
	padding: 0.4rem 0 0.4rem 1rem;
}
.timeline-number {
	color: var(--accent);
	font-weight: 600;
	font-variant-numeric: tabular-nums;
}
```

```mdx
<Timeline>
- **Monday:** draft the brief
- **Tuesday:** review with the team
- **Friday:** publish
</Timeline>
```
