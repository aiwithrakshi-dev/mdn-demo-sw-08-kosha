# Kosha — Design System

Kosha is a spend-control layer and simulated wallet for AI agents. The interface has to do something unusual: make an autonomous, invisible actor (an agent spending money) feel legible, bounded and accountable. The design direction is called **The quiet vault** — the calm of a well-kept treasury ledger, not the noise of a fintech dashboard.

## 1. Direction

Three candidate directions were explored before building:

1. **The quiet vault** (chosen) — warm ivory paper, deep ink, one burnished copper accent, hairline rules, embossed seal. Feels like a private bank's internal ledger: exact, restrained, trustworthy.
2. **Terminal ledger** — dark monospace terminal aesthetic. Rejected: reads as a developer tool, not something a finance director would approve spending on.
3. **Editorial broadsheet** — newspaper rules, serif numerals, columns. Rejected: beautiful but hard to scan in dense approval queues, and it fights the live ledger column.

The chosen direction mixes Swiss bank-document modernism with the physical ritual of a treasury seal. Numbers are the hero; copper marks human action; green, red and amber are reserved strictly for decision states.

## 2. Colour

Defined once as CSS variables in `client/src/styles/tokens.css` and mapped to Tailwind theme tokens (`client/tailwind.config.ts`). No raw hex values are allowed in components — `pnpm lint:design` enforces this.

| Token | Value | Use |
| --- | --- | --- |
| `--paper` | `#FAF8F5` | Page background — warm ivory |
| `--surface` | `#FFFFFF` | Cards, panels, sticky bars |
| `--surface-2` | `#F1EEE9` | Quiet section bands, table stripes |
| `--ink` | `#16181B` | Primary text, dark panels |
| `--ink-2` | `#62656B` | Secondary text, labels |
| `--line` | `#E2DDD5` | Hairline rules, borders |
| `--primary` | `#9C4A22` | Burnished copper — actions, seals, active state |
| `--primary-deep` | `#5E2C14` | Hover/pressed copper |
| `--on-primary` | `#FFF9F2` | Text on copper |
| `--approved` | `#1E7A4C` | Approved decisions only |
| `--declined` | `#B42318` | Declined decisions only |
| `--waiting` | `#8A5D00` | Waiting / needs a human only |

Colour is never the only signal: every status is a word, an icon and a colour, and every monetary figure uses tabular numerals.

## 3. Typography

- **Hanken Grotesk** — UI and display. Weights 400/500/600/700/800. Self-hosted via `@fontsource`.
- **Martian Mono** — money, agent IDs, mandate IDs, hashes, receipts. Tabular by default; figures never shift when values update.
- **Noto Sans Kannada / Devanagari** — fallbacks so agent purposes written in local languages render correctly.

Scale (Tailwind `fontSize` tokens): `display` 56/60 (clamp on mobile), `h1` 40/44, `h2` 30/36, `h3` 22/28, `body` 16/26, `body-sm` 14/22, `label` 12/16 with 0.04em tracking, uppercase for kickers. Money uses `text-money` (Martian Mono, 13–14 px in tables, 40 px in heroes).

## 4. Space, radius, elevation

- 4 px base grid; sections use 56/80 px vertical padding on mobile/desktop; page max width `max-page` = 1200 px with 16/24 px gutters.
- Radius: 6 px inputs and small chips, 10 px cards, 14 px large panels, 999 px pills. Nothing rounder — it should feel cut from paper, not bubbled.
- Elevation: a single soft shadow (`shadow-1`) for raised panels; `shadow-2` only for the floating decision card and film frame. Depth comes from hairline rules, not shadow stacks.

## 5. Components

All primitives live in `client/src/components/ui/` and are demonstrated live at `/app/design-system`.

| Component | Notes |
| --- | --- |
| `Button` | Variants primary (copper), secondary (paper + rule), ghost, danger; sizes sm/md; loading spinner; disabled controls always explain themselves via `title` |
| `Input`, `Textarea`, `Select`, `MoneyInput` | Money input parses ₹ with Indian digit grouping and stores integer paise |
| `StatusBadge` | approved / waiting / declined / frozen / expired / simulated — word + icon + colour |
| `RuleRow` | One policy rule: name, input, limit, PASS/FAIL/REVIEW |
| `Seal` | Embossed round seal with ring text; used on receipts, film end card, sign-in |
| `ReceiptView` | The canonical receipt layout (sentence, rule table, latency, SHA-256 hash, signature state) |
| `Sheet`, `Dialog`, `Tabs`, `Tooltip`, `Toast` | Radix primitives styled to the paper theme |
| `Watermark` | Fixed vertical "mydesignnexus" credit on the right edge of every app screen |
| `LiveFeed` | Single ledger column with new decisions sliding in at the top |
| `KillSwitch` | Two-step freeze-all control with typed confirmation |

Every list has empty, loading (skeleton) and error states. Every destructive action is two-step with a typed or explicit confirmation.

## 6. Layout paradigms

- **Public site** — document pages: an 8 px rhythm of hairline rules, generous margins, a sticky masthead with the seal wordmark. The landing page tells one story top to bottom: introduction → product film → problem → six-move story (pinned scroll) → interactive mandate → developer surface → trust → FAQ → contact → footer.
- **App** — a persistent left rail (grouped: Operate, Money, Understand, Settings), a top bar with org, live indicator and search, and content on paper. Detail pages use a two-column document layout: the record on the left, actions and metadata on the right.
- **Receipts** — read at a 64-character measure, like a printed slip.

## 7. Motion

- GSAP for scroll-driven story and reveals; Framer Motion for UI state transitions; Lenis for smooth scroll on the landing page only.
- Durations 0.1–0.5 s, `power3.out`, 8–14 px entrances. Seals stamp with a scale settle (0.96 → 1), never a bounce.
- The live feed animates height and opacity on insert; numbers cross-fade rather than count up.
- `prefers-reduced-motion` disables Lenis, reveals and stamps — content is always present without motion.

## 8. Voice

Plain, confident, specific. Short sentences, real numbers, no exclamation marks, no growth-hack filler.

- "Let your AI agents spend, safely."
- "Declined: the monthly cap would be exceeded."
- "This is a simulated wallet. No real money moves."
- Buttons say what they do: "Sign mandate", "Freeze agent", "Approve ₹18,400".

## 9. Accessibility

- Semantic landmarks, one `h1` per page, labelled form fields, visible focus rings in copper.
- Contrast: ink on paper 13.8:1, ink-2 on paper 6.2:1, copper on paper 5.1:1, paper on copper 6.4:1 — all AA or better.
- Status is never colour-only; icons and words carry the meaning.
- Keyboard: all dialogs trap focus (Radix), Escape closes, tables are navigable, skip-link to content.

## 10. Credits

Design and development by **mydesignnexus** appears in: the public footer, the app rail footer, the vertical watermark on every app screen, every receipt (foot), the film watermark and end card, the WhatsApp contact block on the landing page, `/app/about`, and the README/package metadata. WhatsApp: +91 8861 241984 · https://www.mydesignnexus.in/
