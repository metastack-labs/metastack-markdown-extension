# Component kits

A component kit tells MetaStack Markdown how to show MDX tags such as `<PromptBlock>` or `<Tip>` in your documents. A kit is a Markdown file of HTML templates and CSS. It contains no code, so it works in a browser extension and anyone can write one.

The extension ships with one kit, **MetaStack**, which renders MetaStack's content components (`PromptBlock`, `Callout`, `GuideImage`, `ShotPlaceholder`, `Steps`, `Checklist`, `Kbd`, `PullQuote`). Its source, [`src/kits/metastack.kit.md`](../src/kits/metastack.kit.md), is a complete working example.

## Three ways to start

- **New kit:** Settings → Components → **New kit** opens a starter kit with three example components. It's also in the repository as [`src/kits/starter.kit.md`](../src/kits/starter.kit.md).
- **Create a component:** when a document uses a tag no kit renders, the document shows a box in its place with **Create a component for `<Tag>`**. That opens a kit already set up for that tag, with a props table and an example built from how the document uses it.
- **Edit a copy:** in Settings → Components, the pencil next to any kit (the built-in one included) opens a copy you can change.

Each of these opens the kit as a document in Split view. Its examples render live as you type, and a bar above the document says what it defines. Choose **Install kit** (or **Update kit**) there, then keep the file with **Save a copy**. To install a kit file someone sent you, use **Install from file…** in Settings → Components.

## A kit file

````markdown
---
kit: Team notes
description: Components for our team's notes.
---

# Team notes

Anything before the first `##` heading is documentation, except css blocks,
which style every component in the kit:

```css
.card { padding: 1rem; border: 1px solid var(--line); border-radius: 12px; }
```

## Tip

The first paragraph describes the component.

| Prop | Required | Default | Allowed values |
| --- | --- | --- | --- |
| title | | Tip | |
| tone | | info | info, warning |

```html
<aside class="card tip" data-tone="{{tone}}">
  <p class="tip-title">{{title}}</p>
  {{children}}
</aside>
```

```css
.tip[data-tone="warning"] { background: var(--warning-soft); }
```

```mdx
<Tip tone="warning">Back up the folder first.</Tip>
```
````

- **`kit:`** in the front matter names the kit and marks the file as one. Installing a kit with the same name as an installed one updates it, and a kit named `MetaStack` replaces the built-in one.
- **`## Name`** starts a component, named exactly as it's written in MDX: a capital letter, then letters and digits.
- **` ```html `** is the template. Each component needs exactly one.
- **` ```css `** styles it. Optional, and there can be several.
- **The props table** is optional. Recognised columns are **Prop** (or Name), **Required** (`yes`), **Default**, **Allowed values** (comma-separated) and **Type** (`flag` for a bare attribute like `<Tip open>`). Without a table, every `{{name}}` in the template is an optional text prop.
- **` ```mdx `** blocks are examples. They're previewed while you edit the kit, and nowhere else.

## Templates

Templates are HTML with a few tags in double braces.

| Tag | Shows |
| --- | --- |
| `{{title}}` | The `title` prop, escaped. Works in text and inside quoted attributes, such as `class="tip {{tone}}"` |
| `{{children}}` | The Markdown between the opening and closing tags, rendered. Only between HTML tags |
| `{{#title}}…{{/title}}` | The part inside when `title` has a value (or a flag is set) |
| `{{^title}}…{{/title}}` | The part inside when it doesn't |
| `{{#tone=warning}}…{{/tone}}` | The part inside when `tone` is exactly `warning`; `{{^tone=warning}}` when it isn't |
| `{{#items}}…{{/items}}` | The part inside once per item when the children are a Markdown list, with `{{item}}` (the item), `{{number}}` (1, 2, …) and `{{index}}` (0, 1, …) |
| `{{^items}}…{{/items}}` | The part inside when the children aren't a list |
| `{{count}}` | How many items the list has. `{{#count}}…{{/count}}` shows something only when there is a list |
| `{{id}}` | An id unique to this use of the component, for `aria-labelledby` |
| `{{! note }}` | Nothing: a comment |

Props are always plain text. A document can write `title="…"`, `title={"…"}` or a template literal without `${}`. Anything else, like `title={user.name}`, isn't run: the component shows a note saying that prop must be plain text.

Use complete, static HTML tags and attribute names, and quote every attribute value. Sections and template comments go between complete HTML tags. A resource attribute such as `src`, `srcset`, `poster` or an SVG image's `href` must be exactly one prop, such as `src="{{src}}"`. Its prop cannot have a kit default: the complete address must be written in the document. Fixed addresses, encoded addresses and combinations such as `src="{{host}}/{{path}}"` are rejected. Ordinary navigation links such as `<a href="https://example.com">` are allowed.

A template that starts with an inline element (`<span>`, `<kbd>`, `<code>`, `<mark>`, …) is an inline component, used inside a sentence. Otherwise it's a block.

## Interactive parts

Templates can't contain scripts, but they can use these behaviours:

| Attribute | Does |
| --- | --- |
| `data-action="copy"` on a `<button>` | Copies the text of the element marked `data-copy-source` in the same component. Sets `data-state="copied"` (or `"failed"`) on the button, and writes the button's `data-copied-text` (or `data-failed-text`) into the element marked `data-copy-status`. If the clipboard isn't available, the text is selected instead |
| `data-action="check"` on a checkbox | Marks its list item with `data-checked`, and writes the count into elements marked `data-check-progress`, using their `data-format` (default `{checked} of {total} checked`). Ticks last for the reading session and never change the document |
| `<details>` and `<summary>` | Open and close natively |

## Styles

- CSS only reaches the kit's own components, so plain class names like `.card` are fine and can't affect the rest of the page.
- Use the theme colours so light and dark both work: `var(--fg)`, `var(--fg-muted)`, `var(--fg-subtle)`, `var(--line)`, `var(--line-strong)`, `var(--surface)`, `var(--surface-raised)`, `var(--surface-hover)`, `var(--accent)`, `var(--accent-soft)`, `var(--warning)`, `var(--warning-soft)`, `var(--danger)`, `var(--danger-soft)`, `var(--success)`, `var(--code-bg)`, `var(--font-mono)`.
- Plain rules, plus `@media`, `@supports`, `@container` and `@layer` around them, are kept. Nested CSS, `@import`, `@font-face` and `@keyframes` are removed.
- Nothing may load from the network: `url()` only accepts `data:` URLs, and `image-set()` is removed. Images in templates should come from props, as `GuideImage` does with `src="{{src}}"`.
- Declarations with CSS escapes, comments or brace blocks are removed, including custom properties, so they cannot hide resource loads or escape the kit's scope. Escaped selectors are also removed. SVG presentation attributes accept plain values and local `url(#id)` references; put other styling in CSS blocks.

## Limits and safety

- Kit output is sanitised like the rest of the document: scripts, event handlers, `style` attributes, forms and embeds are removed.
- A kit file can be up to 256 KB of UTF-8 text with up to 100 components. Up to 50 kits can be installed, with a 4 MB limit on the serialized storage data, including JSON escaping. A failed save leaves the previous installed kits in place and reports an error.
- Templates can't contain `<script>`, `<style>`, raw-text elements such as `<textarea>`, SVG animation elements, `style="…"` or `on…=` handlers, or load from fixed web addresses; the kit reports each of these with its line. Complete resource addresses provided by document props are allowed.
- Sections can nest up to 32 levels. A repeating `{{#items}}` section cannot contain another repeating list section. Rendering also has work and output limits; a component that exceeds them shows a message while the rest of the document stays readable.
- Installed kits are kept in the extension's local storage and never leave your computer. See the [privacy policy](../PRIVACY.md).
- A component needing real logic, such as fetching data or keeping state beyond the behaviours above, can't be written as a kit. Browser extension stores don't allow extensions to run code they didn't ship with.
