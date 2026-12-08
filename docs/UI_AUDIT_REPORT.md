# UI audit report

Method: every route was captured at 1280×800 with Playwright (`scripts/qa-shots.ts`) and the public landing page as a full-page capture (8,388 px tall, split into segments for review). Five workspace screens and the landing story were also captured at 390×844 (`scripts/mobile-shots.ts`). Each capture was reviewed for layout, data, empty states, copy and credit placement. This report lists what was found and what was changed; the final capture set is in `qa/shots/` and `qa/mobile/`.

## Issues found and fixed

| # | Screen | Issue | Fix |
| --- | --- | --- | --- |
| 1 | Everywhere `cn()` is used | **Type scale silently dropped.** `cn('text-body-sm text-ink')` was merged as two text colours, so the custom font-size class was removed and body text rendered at the browser default 16 px. Buttons, labels and table text were all slightly too large. | Taught `tailwind-merge` the custom size keys in `client/src/lib/cn.ts` with `extendTailwindMerge`. Type rhythm now holds on every screen. |
| 2 | Landing | Raw hex colours in the terminal mock and the code panel bypassed the token layer; design lint failed with 9 errors. | Replaced with tokens and added a `.panel-dark` class that keeps those two panels dark in both themes without leaking into the light theme. `pnpm lint:design` passes. |
| 3 | Landing | The film blurb said "Eight chapters" while the film has seven. | Copy corrected to "Seven chapters". |
| 4 | Landing | The pinned six-move story was 420 vh tall, leaving a long empty stretch in full-page captures and a slow scroll for readers. | Reduced to 330 vh (55 vh per move); the sticky panel still changes step as you scroll, and each step is clickable. |
| 5 | Landing | Scroll-triggered reveals stayed invisible in captures because sections below the fold never entered the viewport. | QA now walks the page before a full-page capture, so what is captured is what a reader sees. |
| 6 | App shell | The vertical mydesignnexus watermark is fixed to the right edge and grazed the border of the last card at 1280 px. | Content now carries extra right padding on desktop, so the watermark sits in the gutter; it stays non-interactive and low-contrast until hover. |
| 7 | Live dashboard | KPI cards showed **₹0.00 / 0 / 0 ms** while the stats query was still loading — fake zeros that read as real data. | KPI and sidebar cards render skeletons while loading. Zeros only appear when the server really returns zero. |
| 8 | Live dashboard | The decision-volume chart drew only one visible bar: the "approved" overlay was positioned with a margin that pushed it out of its parent. | Bars are now stacked inside a relative parent with `bottom-0`; every day in the 14-day window renders, with a minimum height so quiet days are visible. |
| 9 | Approvals | Every waiting request said "expires just now" — the relative-time helper only understood past dates, so a future expiry became a negative number. | Added `untilTime()` ("expires in 20h") and used it on approvals and decision detail. |
| 10 | Playground | Agent, mandate and merchant selects were empty for the first several seconds: the endpoint walked agents → mandates → versions → merchants one query at a time (N+1) over a high-latency managed database. | Rewrote `GET /playground` as three parallel reads plus one `IN` query, assembled in memory. Load time dropped from ~5 s to well under a second of server time. |
| 11 | Anomalies | Evidence was printed raw: "requests in10 minutes: 11 · amount paise: 5800000". | Evidence is humanised: labels from a dictionary, money formatted as ₹, minute values suffixed "min". The score chip is a risk chip, not a red "declined" pill. |
| 12 | Reports | Both charts were blank: they referenced `var(--color-*)` variables that did not exist (tokens are `--primary`, `--line`, …). | Added `--color-*` aliases in `tokens.css` so Recharts and any future chart library resolve the palette. Decline-reason labels are now proper names ("Monthly cap", not "monthly cap"). |
| 13 | Design system | Colour swatches showed the CSS expression `var(--color-paper)` instead of a value. | Swatches read their computed background colour after mount, so the page shows real hex values. |
| 14 | Ledger | A seeded refund was dated three days in the future, which looked like a bug in the ledger. | Refund timestamps are clamped to the past in the seed; reseeded. |
| 15 | Wallets | "Held" showed ₹0.00 with the sub-line "Authorized but not captured", which reads oddly next to waiting approvals. | Holds are only placed on approval, so the card now says "Held when an approver says yes". |
| 16 | Mandate editor | The disabled "Save draft" button did not say why it was disabled. | The button carries a `title`: "Choose an agent and fill the required fields to save." |

## Reviewed and accepted as-is

- **Approvals**: amount, agent, merchant, purpose, the triggering rule, usage meters, risk pill and expiry are all visible without opening the request. Approve/decline both ask for a reason when declining.
- **Decisions**: filters, the rule table with PASS/FAIL/REVIEW, risk signals, ledger rows and the receipt link fit one screen at 1280 px; nothing truncates.
- **Wallets**: balance, held, available, settlement and instruments read in one pass; every card carries the "simulated" label.
- **Merchants**: the allow/deny switch is unambiguous; the denied merchant is labelled in the playground select too.
- **Settings**: tabs are consistent across the six sections; team roles and approval limits line up in a table.
- **Public pages**: docs, guides, privacy and terms share one document layout; the receipt page prints cleanly at 64 characters.
- **Mobile (390 px)**: rail collapses to a bottom bar, tables become stacked cards, the film keeps 16:9, the watermark moves out of the content column. No horizontal scroll on any spot-checked screen.

## Credit surfaces confirmed

Public footer, landing contact block, app rail footer, right-edge watermark on every app screen, receipt footer, film watermark and end card, `/app/about`, `humans.txt`, README and package metadata. `pnpm check:credits` passes.

## Residual notes

- The full-page landing capture still shows a tall band where the pinned story sits, because a sticky panel paints once in a full-page screenshot. In a browser the panel is visible for the whole section; the mobile capture of the same section confirms it.
- Public pages no longer probe `/auth/me` without a readable session hint cookie (`ks_auth`), so the browser console stays silent for signed-out visitors.

## Final pass

The seed was regenerated and the whole capture set rerun. The final numbers:

- `scripts/qa-shots.ts`: 34 routes, **0 console or page errors**.
- `scripts/mobile-shots.ts`: 9 screens at 390 px, **no console errors**; the approvals inbox capture at phone width shows the decision card, its risk chip and the expiry countdown without horizontal scrolling.
- `scripts/a11y-viewports.ts`: axe on seven screens × two themes, **0 violations**; overflow on eight pages × seven viewports × two themes, **112 of 112 clean**.
- Fixes this pass: skeleton `role="status"`, a dedicated `--declined-solid` token for destructive buttons in dark mode, and contrast sampling with reveal animations frozen.

The film was rebuilt from the same seed, so its screenshots match the numbers in the app (TravelDesk at ₹60,000 per trip and ₹3,00,000 a month).

## Layout and spacing pass (page-by-page)

A second pass reviewed all 33 routes at 1440 px and 390 px (`scripts/ui-audit.ts`, captures in `qa/audit/desktop` and `qa/audit/mobile`) plus seven landing sections at both widths (`scripts/landing-shots.ts`, captures in `qa/shots/landing-desktop` and `qa/shots/landing-mobile`). The review focused on text rhythm, alignment, margins and padding, and flex/grid behaviour.

### Root causes found

| # | Area | Issue | Fix |
| --- | --- | --- | --- |
| L1 | Design tokens | The custom spacing scale had no `0.5`, `1.5`, `2.5` or `3.5` steps, so classes such as `py-2.5` silently produced no CSS. Filter rows, table headers and form controls were a few pixels short of their intended padding, which read as misalignment. | Added the half steps to `tailwind.config.ts`. |
| L2 | Design tokens | Custom colours were plain `var(--token)` values without an `<alpha-value>` slot, so every `/50`, `/70` opacity modifier was invalid; `bg-surface-2/70` in `@apply` broke the whole stylesheet. | Colours now resolve through `color-mix(in srgb, var(--token) calc(<alpha-value> * 100%), transparent)`, so opacity modifiers work and still follow the light/dark tokens. |
| L3 | `Select` | `tailwind-merge` treated the arbitrary `bg-[length:…]` classes as background colour and removed `bg-surface`; every select rendered UA grey next to white inputs. | Background position, size and repeat moved to the style attribute; selects now match inputs. |
| L4 | App shell | Header, demo banner, main and footer used four different horizontal paddings (`px-4 md:px-6`, `pr-6/pr-8`), so their left edges never lined up. | One `.page-wrap` container (`max-w-[1360px]`, `px-4 sm:px-6 lg:px-8`) is used by the app shell, public header, public footer, landing, film, docs, guides, receipt and 404 pages. |
| L5 | Public pages | Public containers used `max-w-page` with `px-4 md:px-6`, narrower than the app; landing sections also had inconsistent vertical rhythm. | Same `.page-wrap`, and section padding normalised to `py-16 md:py-24`. |

### Page fixes

- **Decisions**: filter bar uses labelled `FilterField`s on one baseline, date inputs have a 168 px minimum, amounts are right-aligned, the mobile list shows amount, merchant, agent and outcome in three lines, and the receipt header/actions are constrained to the 760 px receipt column.
- **Receipt detail**: rule table cells share one padding, the header actions line up with the receipt, and the page reads top-to-bottom at 760 px.
- **Playground**: the result panel stretches to the height of the form (grid `items-stretch`), selects are white, and scenario chips are `whitespace-nowrap` pills that no longer overlap.
- **Mandates**: list cards use a full-width divider above a three-line summary clamp; the editor keeps a two-column field grid (`gap-x-5 gap-y-4`) with a sticky summary rail.
- **Wallets**: authorizations become stacked cards below `md` (amount, status, time and capture/void/refund actions visible without horizontal scrolling); the table remains from `md` up.
- **Ledger**: mobile rows are three compact lines (date + amount, movement, memo + reference) instead of five, cutting the page height by roughly two-thirds.
- **Reports**: agent performance becomes a mobile list with approved/declined/review counts; the table stays on desktop.
- **Merchants**: mobile meta no longer truncates the spend amount; the amount wraps instead.
- **Approvals**: usage meters sit two-up on phones and four-up on wide screens; the amount, risk and expiry keep one row.
- **Live**: KPI cards are 2×2 on phones with compact padding; feed metadata stays on one line with the agent name truncating; the sparse 14-day spark was replaced by a "Today's outcomes" segmented bar with counts.
- **Agents**: the 30-day chart gained day tracks, a baseline caption and a total; cards stretch to equal height with the spend figure pinned to the bottom.
- **Settings**: tabs scroll horizontally, forms cap at `max-w-2xl/3xl`, switches have screen-reader labels, and the team table has a mobile list.
- **About / Design system**: consistent card padding (`p-5 md:p-6`), section headings, colour swatches readable at five columns, type samples aligned on one label column.
- **Landing / film**: hero, problem, story, features, FAQ and contact all share the page container; the film poster is now a still from the receipt chapter instead of a screenshot of the landing page.

### Verification

- `pnpm check`, `pnpm test` (8/8), `pnpm lint:design`, `pnpm check:credits` and `pnpm build` pass.
- `AXE_ONLY=1 scripts/a11y-viewports.ts`: 0 violations on 7 screens × 2 themes, no overflow.
- Mobile sweep: `document.scrollWidth` equals 390 px on every route checked; the only elements past the viewport are the decorative hero glow and intentionally scrollable code/tables.
