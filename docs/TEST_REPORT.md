# Test report

Run on the seeded demo workspace (`Brightline Ops (demo)`), Node 22, Chromium headless, MySQL (Manus-managed). Commands are run from `/home/ubuntu/kosha`.

## Summary

| Suite | Scope | Result |
| --- | --- | --- |
| `pnpm check` | TypeScript across shared, server, client, scripts | Pass — no errors |
| `pnpm test` | Policy engine unit tests (Vitest) | Pass — 8/8 |
| `pnpm lint:design` | No raw colours outside the token layer | Pass |
| `pnpm check:credits` | Credit, watermark, WhatsApp, website on every surface | Pass |
| `pnpm build` | Production client bundle + server bundle | Pass — `client/dist/index.html`, `dist/index.js` |
| Production boot | `node dist/index.js` on port 3100 | Pass — `/` 200, `/app` 200, `/api/health` 200 |
| `scripts/api-smoke.ts` | 25 API calls including a real spend decision | Pass — all expected statuses |
| `scripts/qa-shots.ts` | 34 routes, console and page errors | Pass — 0 console/page problems |
| `scripts/mobile-shots.ts` | 390 px spot checks, 9 screens | Pass — no console errors |
| `examples` demo | MCP: list mandates, dry run, signed spend, receipt | Pass |

## Unit tests (Vitest)

`tests/policy.test.ts` covers the pure policy engine:

1. Approves a request inside every limit.
2. Declines when the merchant is not on the mandate (deny by default).
3. Declines when the per-transaction cap would be exceeded.
4. Declines when the monthly cap would be exceeded, and names the rule.
5. Declines an expired mandate.
6. Declines outside the allowed hours.
7. Returns `review` when the amount crosses the approval threshold.
8. Declines when the agent is frozen.

```
 ✓ tests/policy.test.ts (8 tests) 31ms
 Test Files  1 passed (1)
      Tests  8 passed (8)
```

The playground, API, MCP server and landing-page preview all call this same function, so these tests cover the decision path used in production code rather than a copy of it.

## API smoke test

`scripts/api-smoke.ts` signs in as the demo owner and calls 25 endpoints, including one real `POST /playground/spend` and the resulting decision. Expected statuses: 200 for reads, 201 for the spend, 401 for the anonymous call, 200 for health. See `docs/FEATURE_AUDIT_REPORT.md` for the full table. Result: **all 25 calls returned the expected status**.

The spend request returns a complete decision (17 rules, latency, receipt token) rather than a stub, which also proves the write path, the ledger hook and receipt creation.

## Browser QA

`scripts/qa-shots.ts` visits 34 routes (9 public/auth, 22 workspace, 3 detail pages), waits for network idle, walks each full page so scroll-triggered reveals fire, and records every console error and page error. Final run: **0 console/page problems**, screenshots in `qa/shots/`.

`scripts/mobile-shots.ts` repeats a subset at 390×844: landing (top, story, film, FAQ), live dashboard, approvals, mandate editor, playground, wallets. Final run: **no console errors**, screenshots in `qa/mobile/`.

Two rounds of visual review found and fixed 16 issues (type-scale merging, loading zeros, chart colours, a missing spacing token that collapsed charts, expiry wording, N+1 playground loading, anomaly evidence formatting and others); they are listed in `docs/UI_AUDIT_REPORT.md`.

## Production build

- `pnpm build:client` — Vite builds the client into `client/dist` (fixed this pass: the script passed a root argument that bypassed `vite.config.ts` and its `@` alias).
- `pnpm build:server` — esbuild bundles the server into `dist/index.js` as CommonJS (fixed this pass: ESM output broke `node-cron`'s `__dirname`).
- `runMigrations` resolves `drizzle/` from the working directory or `MIGRATIONS_DIR` (fixed this pass: `import.meta.url` is not available in the CJS bundle).
- Booting the bundle served `/` and `/app` with 200 and `/api/health` with `{"ok":true,"version":"1.0.0"}`.

## MCP agent demo

`pnpm --filter @kosha/examples demo` connects to `/mcp` with the TravelDesk token, lists mandates, dry-runs a ₹12,500 spend, signs the canonical request with the registered P-256 key, sends it, and fetches the receipt. The decision appears in the live feed with channel `mcp`; the receipt URL and hash are printed.

## What is not covered

- No load test: the workspace is a demo, and the managed database's network latency dominates request time.
- No cross-browser run beyond Chromium; the UI uses standard CSS and Radix primitives.
- PDF receipts are rendered with local Chromium, so the PDF test requires a Chromium binary in the runtime (present in the container).

## Final pass (fresh seed, org 120007)

The demo was reseeded from scratch and every suite was rerun against it.

### Seed is now policy-consistent

The seed used to assign outcomes randomly, which let recorded usage drift above the mandate caps (TravelDesk showed ₹20.15L spent against a ₹3,00,000 daily cap, and the MCP demo was declined by a cap that could never have been reached by a policy-checked agent). The generator now replays 2,000 candidate requests per agent in chronological order against that agent's real limits — per-transaction cap, daily, weekly and monthly caps, total ceiling, allowed hours and approval threshold — and records the outcome that the policy engine would have produced. A small headroom is kept under each cap so the live MCP demo (₹12,500) is always approvable. TravelDesk now uses the brief's own numbers: ₹60,000 per trip, ₹3,00,000 a month, approval above ₹25,000. Result: 1,322 decisions (908 approved, 399 declined, 15 above threshold), 136 today, three waiting in the inbox, and every cap bar on screen agrees with its usage figure.

### Signed agent requests (`scripts/agent-auth-checks.ts`)

| Check | Expected | Actual |
| --- | --- | --- |
| Valid signed request | 201 | 201 |
| Amount tampered after signing | 401 `bad_signature` | 401 `bad_signature` |
| Timestamp 10 minutes old | 401 `stale_timestamp` | 401 `stale_timestamp` |
| Reused nonce | 409 `nonce_replayed` | 409 `nonce_replayed` |
| Repeated idempotency key | same decision id | same decision id |
| Decision persisted | row present | row present |

### Auth, approvals and the kill switch (manual API checks)

A fifth wrong password returns 401 with "locked for 15 minutes", and the correct password on the sixth attempt returns 423 `account_locked`; the test account was unlocked afterwards. As the approver with a temporarily lowered limit, approving without a password returned 403 `step_up_required`, a wrong password returned 403 `step_up_failed`, and the right password returned 403 `above_approval_limit`; the limit was restored. Approvals now always require step-up when approving (server change made in this pass), matching the password prompt the inbox already showed. Freezing TravelDesk returned `{"status":"frozen"}`, the next signed request was declined with "The agent is frozen by the kill switch", unfreezing restored `active` and the following request was approved.

### Receipts

A decision receipt token served the public page (`/receipt/:token`, 200), the receipt API (200) and the PDF (`application/pdf`, 53 KB, three pages).

### Accessibility and layout (`scripts/a11y-viewports.ts`)

axe-core 4.14.1 (installed locally and injected inline so the app's CSP stays strict) ran on seven screens in both themes: 14 runs, **0 violations of any impact, 0 serious or critical**. Three real issues were fixed: the page skeleton put `aria-label` on a generic `div` (now `role="status"`), the destructive button used the light-theme red as a solid fill with white text in dark mode (new `--declined-solid` token), and reveal animations were being measured mid-fade (the script now samples elements fully opaque, which is how they are read once on screen).

The overflow sweep covers 112 combinations (seven viewports from 360 to 1920 px, light and dark, eight pages): **112 of 112 pass with 0 px horizontal overflow**.

### Persistence

Decision count read 1,330 immediately before a server restart and 1,330 after it; `/api/health` returned 200. Data lives in the managed MySQL database, not in process memory.

### Dependencies

No Supabase, Stripe or other payment, card-issuing, analytics or third-party database package appears in any `package.json`. Money, cards and merchants are simulated in this repository.

### Film

The rebuilt film is 122.2 s (brief: 100–130 s) with seven chapters; the database row records 122 s. Captions, chapters, transcript and poster were regenerated from the same timeline.

### Bundle sizes (production build)

The landing route loads about 146 KB gzip of JavaScript (index + landing chunk + shared vendors), inside the 240 KB budget. The vault gate is a separate lazy chunk of 120 KB gzip, inside the 200 KB 3D budget after the scene moved from React Three Fiber to raw three.js (DECISIONS D24); charts load only on report screens (154 KB gzip).
