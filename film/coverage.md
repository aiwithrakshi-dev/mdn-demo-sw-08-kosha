# Product film coverage

**Kosha — a film by mydesignnexus.** 2 min 2 s (122.2 s), 1920×1080, 30 fps, English narration (Charon, en-IN), burned-in captions plus a WebVTT track. Seven chapters, each built from a real screenshot of the seeded workspace, captured in the same pass as the film.

| # | Chapter | Starts | Narration covers | Picture |
| --- | --- | --- | --- | --- |
| 1 | Every agent needs a leash | 0:00 | Agents book, buy and pay; a bad prompt becomes a purchase nobody approved | Live decision feed |
| 2 | A mandate is a promise, signed | 0:16.7 | Signed, versioned policy: who, where, what, how much, until when; caps per transaction/day/month; merchants, categories, countries, hours; every change a new version | Mandate detail with rules and signature card |
| 3 | A decision in under a second | 0:37.1 | Rules checked in order (identity, signature, nonce, dates, merchant, category, caps, risk); approved, declined or needs a human; declines name the failed rule; recorded before money moves | Playground and decision detail with rule table |
| 4 | When a policy isn't enough | 1:01.0 | Large requests wait with the cart, the triggering rule and the agent's history; a person approves with their own limit | Approvals inbox |
| 5 | Every rupee leaves a receipt | 1:17.5 | Holds, capture, double-entry ledger, hash-sealed receipt, public link and PDF | Wallet, ledger, receipt |
| 6 | One switch, every agent | 1:38.4 | Kill switch freezes every agent, declines new requests, writes an incident; webhooks and audit trail | Agents frozen, activity |
| 7 | End card | 1:58.2 | "Kosha — let your AI agents spend, safely." Design & development by mydesignnexus; WhatsApp +91 8861 241984; www.mydesignnexus.in | Seal, wordmark, credit |

Chapter start times are exactly those in `out/chapters.json`, which also drives the chapter list under the player.

## Brief coverage (Section 13)

| Required beat | Where |
| --- | --- |
| The problem: agents can act but cannot safely pay | Chapter 1 |
| Mandates as the control surface | Chapter 2 |
| Real-time, deny-by-default policy decision | Chapter 3 |
| Human approval for what policy cannot decide alone | Chapter 4 |
| Money movement with holds, ledger and receipts | Chapter 5 |
| Kill switch and audit | Chapter 6 |
| Brand, tagline and credit | Opening watermark, end card |
| Narration | All chapters; transcript in `out/transcript.md` |
| Captions | `out/captions.vtt`, burned in as single-line captions |
| Chapters | `out/chapters.json`, listed under the player |
| Placement | Directly after the landing introduction, before "The problem" |

## Files

- `out/kosha-film.mp4` — 1080p H.264 + AAC, faststart, 122.2 s
- `out/kosha-film-poster.jpg` — poster frame
- `out/captions.vtt` — WebVTT captions
- `out/chapters.json` — chapter titles and start times
- `out/transcript.md` — full narration with chapter headings
- `audio/ch1–6.wav` — narration clips
- `scenes/*.png` — captured app screens
- `build.ts`, `register.ts` — build and database registration

## Claims discipline

The narration says "in under a second" for the decision itself, which is the engine's own time in the seeded data. It does not quote marketing latencies, and the UI's "p95 decision time" KPI is measured from real decisions, not a constant. The film was rebuilt after the seed became policy-consistent, so the mandate numbers spoken and shown (₹60,000 per trip, ₹3,00,000 a month, ₹25,000 approval threshold) match the workspace.
