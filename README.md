# Kosha

**MDN-DEMO-SW-08** · demo project by [MyDesignNexus](https://github.com/aiwithrakshi-dev)

| | |
|---|---|
| Demo number | MDN-DEMO-SW-08 |
| Live demo | https://kosha-lfegkuhy.manus.space/ |
| Prompt | https://drive.google.com/file/d/15EKGExAOcgvcXoYv0VkFuVd__FmlJx72/view?usp=sharing |
| Source archive | https://drive.google.com/file/d/1WtOlKJBCvmS5v2vZcVL_OG9trngILXSL/view?usp=sharing |
| Platform | manus.im |
| Developer | Rakshith |
| Licence | [MIT](LICENSE) |

---

# Kosha — spend controls for AI agents

Signed mandates, real-time policy decisions, human approvals and a receipt for every rupee an AI agent tries to spend. Simulated money, real enforcement: every screen in this demo reads and writes a live MySQL database through the Express API — there is no mock data layer.

Design & development by **mydesignnexus** — [https://www.mydesignnexus.in/](https://www.mydesignnexus.in/) · WhatsApp [+91 8861 241984](https://wa.me/918861241984).

## What is in the box

| Layer | What it does |
| --- | --- |
| **Mandates** | Versioned, ES256-signed spend policies (merchants, categories, countries, caps per transaction/day/week/month/total, hours, approval threshold, funding instrument). Every change is a new signed version; revocation is immediate. |
| **Policy engine** | Deny-by-default evaluation of identity, token scopes, signature, nonce replay, mandate dates, hours, merchant deny list, category, country, currency, caps, cart total, risk and approval threshold. Every rule is returned with input, limit and result. |
| **Risk** | 30-day amount spikes (3σ), first-time merchants, velocity bursts, off-hours requests, repeated declines. Scores above 70 go to a human; above 90 are declined. |
| **Approvals** | Requests above a mandate threshold wait in an inbox with the cart, the triggering rule, the agent's recent history and the approver's own limit. Approving requires step-up authentication (password); requests expire automatically. |
| **Wallets & ledger** | Simulated funding, holds on approval, capture and refund, and a double-entry ledger that always balances (`wallet_available`, `wallet_held`, `merchant_settlement`, `funding_source`). |
| **Receipts** | Every decision gets a hash-sealed receipt with the rule-by-rule explanation, a shareable public link and a PDF. |
| **Kill switch** | One switch freezes every agent, releases nothing, declines new requests and writes an incident. |
| **MCP + REST** | Agents talk to `/mcp` (Streamable HTTP) with a bearer token and signed requests, or to `/api/v1/agent/*`. |
| **Film** | A narrated product film (six chapters + end card) built from real screenshots of the running app, with captions, chapters and a poster. |

## Stack

React 18 + TypeScript + Vite + Tailwind, TanStack Query, React Router, Recharts and a small Three.js vault scene; Express + TypeScript, Drizzle ORM on MySQL, zod validation, pino logging, node-cron jobs, SSE live feed, Playwright (Chromium) for receipt PDFs and screenshots.

## Run it locally

```bash
pnpm install
pnpm db:migrate          # apply Drizzle migrations
pnpm seed -- --force     # deterministic demo data (Brightline Ops)
pnpm dev                 # http://localhost:3000
```

Environment: `DATABASE_URL` (required), `PORT` (default 3000), `SESSION_SECRET`, `MASTER_KEY`, `APP_URL`, `DEMO_MODE` (default `true`). Without `SESSION_SECRET`/`MASTER_KEY` the server derives stable development keys from `DATABASE_URL`.

Other commands:

```bash
pnpm check               # TypeScript, no emit
pnpm test                # policy engine unit tests (vitest)
pnpm lint:design         # no raw colours outside the token layer
pnpm check:credits       # mydesignnexus credit, watermark and WhatsApp contact
pnpm build               # client bundle + server bundle (dist/index.js)
pnpm start               # production server (serves client/dist)
pnpm film                # rebuild the product film (needs film/audio + film/scenes)
pnpm exec tsx scripts/qa-shots.ts   # screenshot every route with Chromium
pnpm exec tsx scripts/mobile-shots.ts  # 390 px spot checks
pnpm exec tsx scripts/api-smoke.ts     # 25 API calls incl. a real spend decision
pnpm exec tsx scripts/agent-auth-checks.ts  # signature, timestamp, nonce, idempotency
pnpm exec tsx scripts/a11y-viewports.ts     # axe + overflow, 7 viewports, 2 themes (AXE_ONLY=1 for axe alone)
pnpm --filter @kosha/examples demo  # MCP agent demo against a running server
pnpm exec tsx film/verify-sync.ts   # film, captions, chapters, transcript and DB row agree
pnpm exec tsx film/clips.ts         # cut and register the six feature clips for /guides
k6 run -e BASE_URL=http://localhost:3000 load/decisions.js  # load test (needs k6)
```

Docker: `docker build -t kosha . && docker run -p 3000:3000 -e DATABASE_URL=... kosha`.

## Demo accounts

Password for all demo users: `Demo@12345`.

| Email | Role | Notes |
| --- | --- | --- |
| owner@brightline.demo | owner | full access, no approval limit |
| finance@brightline.demo | finance_admin | approves up to ₹5,00,000 |
| approver@brightline.demo | approver | approves up to ₹50,000 |
| dev@brightline.demo | developer | mandates and playground |
| audit@brightline.demo | auditor | read-only |
| admin@kosha.demo | platform admin | `/app/admin` |

Demo agent token: `ksa_live_traveldesk_7Qx4mR2vB9nK1sT6` with the private key in `examples/demo-agent-key.json`.

## Agent access

MCP endpoint: `POST /mcp` with `Authorization: Bearer <agent token>`. Tools: `list_my_mandates`, `check_spend`, `request_spend`, `get_decision`, `get_receipt`, `list_my_transactions`, `request_mandate_change`. Spend requests must be signed (ECDSA P-256, base64url, canonical JSON with the agent id) and carry a nonce and timestamp.

REST: `POST /api/v1/agent/spend`, `GET /api/v1/agent/decisions`, `GET /api/v1/agent/mandates`.

## Repository layout

```
client/      React app (public pages, app shell, screens, design system)
server/      Express API, policy engine, MCP server, jobs, seed, migrations
shared/      zod schemas, policy evaluator, money formatting, credits
film/        film build script, narration, scenes, rendered output
examples/    MCP agent demo and demo key
scripts/     QA screenshots, design lint, credits check, server bundle
tests/       policy engine tests
docs/        decisions, audits, test report, acceptance checklist
```

## Credits

Kosha is designed and developed by **mydesignnexus**. The credit appears in the public footer, the workspace footer and sidebar, the watermark on app screens and receipts, the product film, `/humans.txt`, and the package metadata.

WhatsApp Contact: **+91 8861 241984** · [www.mydesignnexus.in](https://www.mydesignnexus.in/)
