# Store listing

Copy and answers for the Chrome Web Store, Firefox Add-ons (AMO) and Edge Add-ons. Keep this file in step with [PRIVACY.md](../PRIVACY.md) and the manifest. `scripts/verify-build.ts` fails the build if the permissions drift from what's justified here.

## Shared fields

| Field | Value |
| --- | --- |
| Name | MetaStack Markdown |
| Summary | Drop local Markdown files or folders into your browser to read, edit and organise them. |
| Language | English |
| Homepage | https://github.com/metastack-labs/metastack-markdown-extension |
| Support | https://github.com/metastack-labs/metastack-markdown-extension/issues |
| Privacy policy | https://github.com/metastack-labs/metastack-markdown-extension/blob/main/PRIVACY.md |
| Licence | MIT |

The name and summary come from `public/_locales/en/messages.json`; change them there first.

## Description

Use this for Chrome and Edge. For Firefox, replace the "Open .md files from anywhere" paragraph and the last note with the Firefox versions below.

```text
MetaStack Markdown turns your browser into a workspace for the Markdown files on your computer. Drop in a file or a whole folder to read it, edit it and keep it organised. Your documents stay on your computer.

READ
• GitHub-style rendering: tables, task lists, footnotes, alerts, syntax highlighting, math and Mermaid diagrams
• An outline of the headings, plus word count and reading time
• Relative links and images open from the document's own folder
• Light and dark themes, with adjustable text size, line spacing and page width
• MDX components like prompt blocks and callouts, and your own components defined in a simple kit file, with no code

EDIT
• Read, Edit and Split views, with a live preview as you type
• Saves exactly what you wrote: nothing is reformatted and line endings are kept
• Tick task-list checkboxes right in the preview

ORGANISE
• Open folders and browse them in a sidebar that hides ignored and dependency folders
• Create new documents in the open folder
• Your folders are remembered between sessions, and changes save straight to disk

OPEN .MD FILES FROM ANYWHERE
Turn on "Allow access to file URLs" in the extension's details, and any Markdown file you open in the browser, by dragging it onto a tab or from your file manager, opens in the workspace instead of as plain text.

PRIVATE BY DESIGN
No accounts or analytics. Your browser reads and saves your files directly; documents and component kits are not uploaded. Images hosted on the web load from their original websites when a document displays them.

Open source under the MIT licence: https://github.com/metastack-labs/metastack-markdown-extension
```

Firefox versions of the two changed parts:

```text
OPEN .MD FILES FROM ANYWHERE
Any Markdown file you open in Firefox, by dragging it onto a tab or from your file manager, opens in the workspace instead of as plain text.
```

```text
A NOTE ON SAVING
Firefox doesn't let extensions write to files on disk, so Save downloads a copy of your document. Everything else works the same as in Chrome.
```

In the Firefox description, also remove the last Organise bullet: remembering folders and saving to disk work only in Chrome and Edge.

## Chrome Web Store

**Store listing**

- Category: Developer Tools
- Graphic assets:
  - Store icon: [`public/icons/128.png`](../public/icons/128.png)
  - Small promo tile (440×280): [`assets/brand/store/promo-small.v1.png`](../assets/brand/store/promo-small.v1.png)
  - Marquee (1400×560, optional): [`assets/brand/store/marquee.v1.png`](../assets/brand/store/marquee.v1.png)
  - Screenshots (1280×800, 1–5): see [Screenshots](#screenshots)

**Privacy practices**

| Field | Answer |
| --- | --- |
| Single purpose | View, edit and organise Markdown files stored on the user's computer. |
| `storage` justification | Stores display settings and component kits installed by the user locally. It also holds local file text, file URLs and folder entries to pass them from a file tab to the workspace. Entries older than 7 days are removed when the background process starts or another local file opens; at most 20 are kept. Nothing is sent to MetaStack Labs. |
| Host permission justification (`file:///*`) | A content script runs only on `file://` pages, never on websites. When the browser opens a local Markdown file or folder listing, it reads that text or listing and opens it in the extension's workspace. |
| Remote code | No. All JavaScript, rendering libraries and fonts are bundled. Component kits contain HTML templates and scoped CSS, not executable JavaScript. Document HTML is sanitized before display. |
| Data usage | Tick **Website content**: the extension reads the Markdown files the user opens, on the device only. The Chrome Web Store asks for disclosure even when data never leaves the device. Then tick all three certifications. |
| Privacy policy URL | https://github.com/metastack-labs/metastack-markdown-extension/blob/main/PRIVACY.md |

Google's [user-data FAQ](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq) requires disclosure of local processing too. The Website content answer describes the documents the user chooses to open, not collection of their browsing history. Confirm the three certifications in the dashboard: data is not sold or transferred outside approved uses, not used for unrelated purposes, and not used for creditworthiness or lending.

For the first upload, use the prepared files and steps in [chrome-submission.md](chrome-submission.md).

## Firefox Add-ons

- Upload `.output/*-firefox.zip`. When asked whether the add-on needs source code to review, choose **Yes** and upload `.output/*-sources.zip`.
- Compatibility: Firefox only, not Firefox for Android.
- Categories: Web Development
- Licence: MIT License
- Privacy policy: paste [PRIVACY.md](../PRIVACY.md) (optional for add-ons that collect no data, but it saves reviewer questions).
- Notes to reviewer: "Build instructions and notes are in SOURCE_CODE_REVIEW.md at the root of the sources zip."
- Screenshots: the same images as the Chrome Web Store.

## Edge Add-ons

Upload the Chrome zip (`.output/*-chrome.zip`) in Partner Center and reuse the Chrome listing, privacy answers and images.

## Screenshots

The prepared set in `assets/brand/store/` uses the original captures in `assets/screenshots/`, resized to an opaque, full-bleed 1280×800 image without cropping. A small aspect-ratio adjustment (about 4%) keeps every UI control visible. Run `node scripts/store-screenshots.ts` to reproduce them. No UI content is generated or retouched.

| File | Shows |
| --- | --- |
| `screenshot-welcome.v2.png` | Opening a local file, folder or new document |
| `screenshot-reading.v2.png` | Reading with a folder sidebar, front matter and outline |
| `screenshot-folders.v2.png` | Browsing a local folder |
| `screenshot-settings.v2.png` | Theme, text size and reading layout controls |

Review these images before upload. The reading capture contains the source document's front matter, including internal links and a ticket reference. The captures predate component kits and do not demonstrate that feature. At least one screenshot is required; use the welcome image if you prefer to leave the document capture out.

For future captures at exactly 1280×800:

1. Open the workspace, then DevTools (<kbd>F12</kbd>), turn on the device toolbar (<kbd>Ctrl</kbd>/<kbd>⌘</kbd> <kbd>Shift</kbd> <kbd>M</kbd>), and set **Responsive** to 1280 × 800 with a device pixel ratio of 1.
2. From the device toolbar's **⋮** menu, choose **Capture screenshot**.

Suggested set, using the files in [`examples/`](../examples):

1. `examples/README.md` in Read view, light theme, with the sidebar and outline open.
2. The same document in Split view, mid-edit.
3. `examples/math-and-diagrams.md` in dark theme.
4. `examples/syntax-highlighting.md` in dark theme.
5. The welcome screen with a folder being dragged in.

Save new captures as versioned PNGs in `assets/brand/store/` and add each to [`assets/brand/assets.json`](../assets/brand/assets.json). See Google's [image requirements](https://developer.chrome.com/docs/webstore/images).
