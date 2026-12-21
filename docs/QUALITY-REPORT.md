# Quality report

Measured in this workspace on December 21, 2026. A cell says "not run" only when the tool was not available here.

## Bundle

Initial JavaScript budget is 120 KB gzip (122,880 bytes), excluding the lazy PDF chunks.

| File | Role | Gzip bytes |
| --- | --- | --- |
| `index-DUYsYl1N.js` | initial | 24,137 |
| `pdf-BqyQukQ3.js` | lazy pdf-lib | 178,194 |
| `pdf-BvGqRKIj.js` | lazy wrapper | 2,450 |

Initial total: **24,137 bytes gzip** (under the 120 KB budget). Lazy PDF total: 180,644 bytes gzip. `scripts/check-budgets.mjs` passed. The PDF library is not in the initial chunk.

## Lighthouse

Lighthouse was **not run**. This environment has Playwright's Chromium headless shell only. There is no Lighthouse CLI and no full Chrome binary, so mobile scores, LCP, CLS, TBT, FCP, and transfer size from Lighthouse are not available.

| Screen | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT | FCP |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Start | not run | not run | not run | not run | not run | not run | not run | not run |
| Bid entry | not run | not run | not run | not run | not run | not run | not run | not run |
| Comparison | not run | not run | not run | not run | not run | not run | not run | not run |

## Throttled start (N4)

Playwright drove Chromium with Chrome DevTools throttling: 150 ms latency, 1.6 Mbps down, 750 Kbps up, and a 4x CPU slowdown. On both the 390x844 phone project and the 1280x800 desktop project, the start screen accepted **Start comparing** and showed **Enter the bids** in under 3 seconds. The test does not print the exact millisecond.

CLS was not measured. Lighthouse was not available, and no separate layout-shift observer was recorded.

## Accessibility checks that did run

Axe (`wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) reported zero violations on start, bid entry, comparison, questions, the export form, export done, the error screen, and the not-found screen, at phone and desktop sizes.

Keyboard: Enter on **Start comparing** moves focus to the bid-entry heading. Each route change focuses that screen's `h1`.

Width: no horizontal page scroll at 320 px, at 640 px (the layout width of a 1280 px window at 200% zoom), and at 1440 px.

Contrast pairs in `docs/contrast.md` meet 4.5:1 for text and 3:1 for graphics and focus. Amber `#C28E3A` is decorative only. The focus ring uses `#AF8034`.

## PDF page images

`pdftoppm` is not installed, so rendered PDF page images were **not run**. Text extraction of the sample export is in the test report: 5 pages, the required line on every page.

## Browsers

Chromium only, via `@playwright/test` 1.66.0 and `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`. WebKit and Firefox were not installed.
