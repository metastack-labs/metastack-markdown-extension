# Chrome store asset preparation

Version 0.1.0 preparation, 1 November 2026. Original captures were supplied by the user. No browser capture or generated product imagery was used.

## Export decision

The first `screenshot-*.v1.png` exports preserved the source aspect ratio with white padding. Independent review found this conflicts with Google's [full-bleed screenshot requirement](https://developer.chrome.com/docs/webstore/images), so those versions are marked `changes-requested` and excluded from the upload handoff.

The `screenshot-*.v2.png` exports fill 1280×800 pixels, use opaque RGB PNG, and preserve the entire captured UI. The approximately 4% change in aspect ratio avoids cutting off toolbar controls. There is no added border, padding, text or generated content. `scripts/store-screenshots.ts` reproduces this transform and refuses to overwrite a version with different bytes.

## Provenance

- Source files: `assets/screenshots/{welcome-screen,reading-view,folder-browser,reading-settings}.webp`.
- Outputs: `assets/brand/store/screenshot-{welcome,reading,folders,settings}.v2.png`.
- Existing icons and promotional images reuse the exact MetaStack mark documented in [assets/brand/README.md](../assets/brand/README.md). They were not redesigned for this release.
- The 128px icon has 96px artwork and 16px transparent padding on each side.
- The small promotional tile is 440×280; the optional marquee is 1400×560.

## Selection before upload

The welcome image can be used alone. The reading image includes internal document front matter, links and a ticket reference; use it only if you want that document content visible publicly. The captures predate component kits and should not be presented as a demonstration of that feature.

Asset versions remain `needs-review` until the publisher accepts the final images. Dimension, transform and provenance checks do not replace that visual decision. No new app UI, responsive-layout or browser QA is claimed by this asset preparation.
