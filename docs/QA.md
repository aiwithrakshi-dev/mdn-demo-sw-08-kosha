# QA runbook

Everything below runs against a seeded demo workspace on `http://localhost:3000`. The demo owner is `owner@brightline.demo` / `Demo@12345`.

## Automated checks

| Command | What it proves | Expected |
| --- | --- | --- |
| `pnpm check` | TypeScript across shared, server and client | no errors |
| `pnpm test` | Policy engine unit tests (Vitest) | 8 tests pass |
| `pnpm lint:design` | No raw colours outside the token layer | "Design lint passed" |
| `pnpm check:credits` | Credit surfaces keep name, WhatsApp, website | "All credit checks passed" |
| `pnpm exec tsx scripts/api-smoke.ts` | 26 API calls including a real playground spend | every call returns its expected status |
| `pnpm exec tsx scripts/qa-shots.ts` | 34 routes, console/page errors, screenshots | only expected `/auth/me` 401s |
| `pnpm exec tsx scripts/mobile-shots.ts` | 390 px spot checks | no console errors |
| `pnpm build` | Production client + server bundle | `dist/index.js` and `client/dist` |
| `pnpm --filter @kosha/examples demo` | MCP agent end to end | mandates listed, dry run, signed spend, receipt |

## Manual checks

### Money and policy

1. **Approved spend.** Playground → TravelDesk → flights preset (₹48,500) → send. Expect `approved`, every rule PASS, a receipt link, and a ledger pair in `/app/ledger` summing to zero.
2. **Human approval.** Raise the amount above the mandate threshold (₹25,000). Expect `waiting`, a row in `/app/approvals` with the triggering rule and risk, and no money moved until approval. Approve with the password; the wallet's held balance moves, then capture settles it.
3. **Declined.** Playground → "Try a denied merchant". Expect `declined` with the merchant rule FAIL and a receipt that names the rule.
4. **Cap breach.** Playground → "Over the per-transaction cap". Expect `declined` naming the per-transaction cap.
5. **Frozen agent.** Agents → freeze TravelDesk (password) → send a spend. Expect `declined` with "agent is not active". Unfreeze and retry.
6. **Expiry.** Mandates → set a mandate to expire yesterday (new version), then send. Expect `declined` naming the date window.
7. **Idempotency.** Send the same request twice with the same idempotency key from the example agent; the second call returns the first decision, not a duplicate.

### Ledger

8. Fund the wallet (₹1,00,000) → two ledger rows (`funding_source` → `wallet_available`). Issue a card, capture an authorization, refund it. Every movement is a pair; the ledger page's balance check stays green.

### People and access

9. Sign in as `approver@brightline.demo` (₹50,000 limit) and try to approve a ₹1,80,000 request: expect the limit message. Sign in as `finance@` and approve: succeeds.
10. Sign in as `audit@brightline.demo`: read-only; mutation buttons are hidden or disabled with an explanation.

### Receipts and sharing

11. Open a decision → Download PDF: one page, rule table, hash. Copy the public link, open it in a private window: renders without login. An unknown token shows the 404 page.

### Operations

12. Anomalies → Scan last hour: new signals appear; Resolve asks for a note.
13. Kill switch → freeze all: every agent shows frozen; new spends decline; audit and notifications record it. Unfreeze all.
14. Settings → Webhooks: add the local sink, press Test; the delivery attempt is listed with its status.
15. Settings → Data → Export: JSON downloads. Reset demo data (typed confirmation) reseeds.

### MCP

16. Run the example agent. It lists mandates, dry-runs a spend, signs and sends a request, then fetches the receipt. The decision appears in the live feed within 20 s with channel `mcp`.

### Film and credits

17. Landing: the film sits directly after the introduction, plays with sound, shows captions, and lists seven chapters. Poster and transcript links work.
18. Footer, rail, watermark, receipt and about page show "mydesignnexus", the WhatsApp number and the website.

## What "pass" looks like

- No red console errors other than the logged-out `/auth/me` probe.
- No screen shows a zero while data is loading; skeletons appear instead.
- No disabled control is unexplained; no destructive action lacks a confirmation.
- No placeholder text, "coming soon", lorem ipsum or hard-coded sample data.
- The ledger always balances; receipts always name the rule that decided.
