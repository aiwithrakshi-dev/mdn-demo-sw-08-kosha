# Build journal

Kosha was built in this workspace (`/home/ubuntu/kosha`) on pnpm 11, Node 22, a Manus-managed MySQL database (Drizzle ORM) and a React 18 + Vite + Tailwind client. The development server runs `pnpm dev` on port 3000 through the platform supervisor, and `pnpm build` produces `client/dist` plus a bundled `dist/index.js`.

The demo workspace is `Brightline Ops (demo)` with slug `brightline`. Every demo account uses the password `Demo@12345`: `owner@`, `finance@`, `approver@`, `dev@` and `audit@brightline.demo`, plus `admin@kosha.demo` for the platform admin console. The TravelDesk agent token is `ksa_live_traveldesk_7Qx4mR2vB9nK1sT6`; its private key lives in `examples/demo-agent-key.json` and the matching public key is registered by the seed. The other seeded agent tokens (CloudOps, Procure, Ads, Research) are listed in `server/src/db/seed.ts`. Migrations `0000`–`0003` are applied with `pnpm db:migrate`; `pnpm seed` seeds the demo, and `pnpm seed -- --force` wipes and reseeds it.

The backend is complete: authentication, agents and tokens, mandates with JWS ES256 signing, the pure policy engine, risk scoring, decisions, receipts (shareable page and PDF through local Chromium), approvals, wallets with a double-entry ledger, merchants, the playground, an MCP server at `/mcp`, agent REST endpoints, ops (team, webhooks, reports, anomalies, incidents, settings), the platform admin, videos, cron jobs and an SSE stream. Everything is mounted under `/api/v1`, public receipt pages under `/api/v1/receipts/:token`, health at `/api/health`, and film media is served from `/media`.

The client is complete: a token-driven design system, the app shell with sidebar, command menu, kill switch and notifications, the public site (landing, film section, docs, guides, legal, receipt, not-found), and every workspace page — live dashboard, approvals, agents, mandates, decisions, wallets, ledger, merchants, anomalies, playground, reports, activity, design system, about, settings and admin. The seed replays 2,000 spend requests per agent against the mandate's own caps, hours and threshold, so recorded usage never contradicts the caps shown on screen.

The product film (about two minutes, seven chapters, captions and a transcript) is built from real screenshots with `pnpm exec tsx film/build.ts` and registered in the database with `film/register.ts`.

Remaining work at hand-off is delivery only: the final acceptance checklist in `docs/ACCEPTANCE.md`, the Section 21 report, and a commit pushed to `origin/main`.
