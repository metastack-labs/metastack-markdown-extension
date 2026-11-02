# First Chrome Web Store submission

Prepared for version **0.1.0**, including component kits. The developer account is ready; the first store item still needs to be created. This is a preparation checklist, not a record of publication or store approval.

## Upload files

The handoff folder is `.output/chrome-web-store/0.1.0/`:

| File | Where it goes |
| --- | --- |
| `metastack-markdown-extension-0.1.0-chrome.zip` | New item → upload package |
| `listing-description.txt` | Store listing → detailed description |
| `listing-fields.json` | Name, summary, language, category and links |
| `privacy-practices.md` | Privacy practices → purpose, permissions and data usage |
| `reviewer-instructions.txt` | Test instructions |
| `images/icon-128.png` | Store icon |
| `images/screenshot-*.png` | Store screenshots; choose 1–4 |
| `images/promo-small.png` | Optional small promotional tile |
| `images/marquee.png` | Optional marquee |
| `release-record.json`, `SHA256SUMS.txt` | Build provenance and integrity; keep locally |

Upload only the Chrome package ZIP, not the handoff folder or a Firefox/source ZIP. `manifest.json` is at the package root. The npm package's `private: true` flag does not prevent Chrome Web Store publication.

To rebuild the handoff from the intended release source:

```bash
bun install --frozen-lockfile
bun run check
bun run zip
bun run verify:sources
node scripts/prepare-chrome-store.ts
```

Use a clean checkout for a release build. The assembly script checks every ZIP entry against the built Chrome files, reads the name and version from the source, and records its commit and working-tree status. Keep the check results in `validation.md` beside the package; assembling files alone does not certify that tests passed.

The selected product name is **MetaStack Markdown**. The package filename and GitHub repository need not match the display name.

## Before submission

1. Review the release record and screenshot selection. Existing captures show actual product UI but predate component kits. The reading screenshot includes internal document front matter; the welcome screenshot is sufficient to meet the one-screenshot minimum.
2. Commit and publish the release source, including `PRIVACY.md`, to the public repository. Confirm the privacy-policy URL contains the component-kit and retention disclosures in this release. A local candidate does not update that public page.
3. Run the repository CI for that commit before creating the release tag. If the source changes after the candidate was built, rebuild and replace the upload ZIP and its checksums.
4. Do a short manual check of opening a file, editing and saving a copy, and installing/removing the starter component kit. Browser QA was not part of the automated preparation. The unpacked Chrome build is `.output/chrome-mv3/` in the release checkout; load it through chrome://extensions → Developer mode → Load unpacked if testing before the store upload.

## Create the listing

1. Open the [Chrome Web Store developer dashboard](https://chrome.google.com/webstore/devconsole) with the registered developer account. Confirm the account's contact email and two-step verification are set up.
2. Choose **New item**, accept the developer agreement if prompted, and upload the Chrome ZIP above. Record the assigned extension/item ID; retain this listing for future updates.
3. Fill **Store listing** from the prepared fields and description. Use English, Developer Tools, and the GitHub homepage/support links. Leave a verified official URL blank if no domain has been verified for this account.
4. Upload the 128×128 icon and at least one 1280×800 screenshot. Promotional images are optional. Review the images as they appear in the listing preview.
5. Fill **Privacy practices** from `privacy-practices.md`, including the public privacy-policy URL. Confirm the dashboard's three data-use certifications after checking the answers.
6. Paste `reviewer-instructions.txt` into **Test instructions**. No account, password, paid subscription or backend is needed to review the extension.
7. In **Distribution**, choose **Free** and **Public** for a free public launch, then select the countries/regions you intend to support. Complete any account-specific trader or contact information the dashboard requests using the publisher's actual details.
8. Save the draft and resolve any errors. Choose **Submit for review** when ready. To control launch timing, turn off automatic publishing on approval; an approved staged submission must be published within Google's stated window (currently 30 days).

After it is live, add the store install link to the README and record the item ID for future updates. Store API credentials are not needed for this first manual upload. Do not put credentials into the package, repository or reviewer notes.

## Reviewer instructions

```text
MetaStack Markdown 0.1.0 is a local Markdown reader/editor. No login, payment, server or test credentials are required.

1. Click the extension toolbar icon to open the workspace. Open file and Open folder work without enabling file-URL access.
2. Choose Open file and select a local .md or .mdx file. Sample files are available from https://github.com/metastack-labs/metastack-markdown-extension/tree/main/examples (download them first).
3. Switch between Read, Edit and Split. Make an edit and use Save a copy to write a separate file. Saving to an existing file or folder uses Chrome's native permission prompt.
4. Open Settings to change the theme, text size, line spacing or page width.
5. Open Settings → Components → New kit. This opens a bundled starter kit in Split view. Choose Install kit to save its HTML templates and scoped CSS locally. Disable or remove it under Settings → Components. Kits cannot run JavaScript; they are data interpreted by bundled code.
6. Optional file-tab integration: visit chrome://extensions, open this extension's Details, and enable Allow access to file URLs. Open a local Markdown file in a normal Chrome tab; it should open in the workspace. Without this setting, use Open file inside the workspace.

Permissions: storage holds preferences, installed component kits and temporary local-file handoffs. The content script matches file:///* only and does not run on websites. There are no broad HTTP/HTTPS host permissions, analytics or remote executable code. Document images may load from the URLs written in those documents, as disclosed in the privacy policy.
```

## References

Requirements checked on 1 November 2026: [first publication](https://developer.chrome.com/docs/webstore/publish), [listing fields](https://developer.chrome.com/docs/webstore/cws-dashboard-listing), [image requirements](https://developer.chrome.com/docs/webstore/images), [privacy fields](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy), and [local data disclosures](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq).
