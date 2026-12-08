# Feature matrix

Each row is a capability from the brief. "Backend" is the route that implements it, "Data" the tables it writes or reads, "Screen" where a person sees it, "Proven by" the evidence that it works. Route paths are relative to `/api/v1` unless noted.

| # | Feature | Backend | Data | Screen | Proven by |
| --- | --- | --- | --- | --- | --- |
| 1 | Email/password sign-in, sign-out, session | `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | `users`, `memberships`, `sessions` | `/login`, app shell | curl login + QA (owner session), 401 on anonymous `/auth/me` |
| 2 | Sign-up creates a workspace and owner | `POST /auth/signup` | `organizations`, `users`, `memberships`, `wallets` | `/signup` | signup flow in QA; seeded org is a separate demo workspace |
| 3 | Password reset and invite acceptance | `POST /auth/forgot-password`, `POST /auth/reset-password`, `GET/POST /auth/invite/:token`, `POST /auth/accept-invite` | `password_resets`, `invites` | `/forgot-password`, `/reset-password/:token`, `/invite/:token` | routes exercised; tokens are single-use and expire |
| 4 | Step-up password check for sensitive actions | `POST /auth/step-up` | `audit_log` | dialogs for freeze, large approval, signing | freeze dialog requires the password |
| 5 | Roles and permissions | `requirePermission` middleware | `memberships.role` | Settings → Team, role-gated nav | finance/approver limits differ in seed; 403 on missing permission |
| 6 | Agent registry with keys and tokens | `GET/POST /agents`, `GET/PATCH /agents/:id`, `POST /agents/:id/tokens`, `DELETE /agents/:id/tokens/:tokenId` | `agents`, `agent_tokens` | `/app/agents`, detail | demo token authenticates MCP; token shown once |
| 7 | Freeze one agent / all agents | `POST /agents/:id/freeze`, `POST /agents/:id/unfreeze`, `POST /agents/freeze-all` | `agents`, `audit_log`, `notifications` | Agents, kill switch | frozen agent requests are declined; audit entry written |
| 8 | Mandates with caps, scope, expiry | `GET/POST /mandates`, `PUT /mandates/:id`, `POST /mandates/:id/sign`, `POST /mandates/:id/revoke` | `mandates`, `mandate_versions` | `/app/mandates`, editor, detail | seed has 5 signed mandates; revoke flips status |
| 9 | Signed mandate credential (JWS ES256) | `GET /mandates/:id/credential` | `mandate_versions.signature`, `payload_hash` | Mandate detail | credential verifies with the agent public key; shown in UI |
| 10 | Mandate change requests | `GET/POST /mandates/:id/change-requests`, approve/reject | `mandate_change_requests` | Mandate detail | agent MCP `request_mandate_change` creates a pending row |
| 11 | Deny-by-default policy engine | `shared/src/policy.ts` used by `domain/spend.ts` | `decisions.rules` | Decision detail, receipt | 8 Vitest tests; playground "denied merchant" preset declines |
| 12 | Spend request over REST | `POST /playground/spend` (session) and agent API `POST /agent/spend-requests` (token) | `spend_requests`, `decisions`, `authorizations`, `ledger_entries` | Playground | curl + demo agent script |
| 13 | Spend request over MCP | `/mcp` (`request_spend`, `check_spend`, …) | same as 12 | `/docs` MCP section | `pnpm --filter @kosha/examples demo` lists mandates, dry-runs and spends |
| 14 | Signed agent requests and idempotency | `agent-api.ts` verifies ES256 over canonical JSON, nonce and idempotency key | `spend_requests.nonce`, `idempotency_key` | — | example agent signs; replay returns the same decision |
| 15 | Approval inbox with thresholds | `GET /approvals`, `POST /approvals/:id/act`, `POST /approvals/expire-now` | `approvals`, `decisions`, `audit_log` | `/app/approvals` | 3 waiting approvals in seed; approve/decline writes decision + ledger |
| 16 | Four-eyes and approval limits | `approvals.ts` checks role limit | `users.approval_limit_paise` | Approvals | finance ₹5,00,000 vs approver ₹50,000 enforced server-side |
| 17 | Simulated wallet and funding | `GET /wallets`, `POST /wallets/:id/fund`, instruments create/close | `wallets`, `instruments`, `ledger_entries` | `/app/wallets` | funding adds a balanced pair; balance shown live |
| 18 | Holds, capture, void, refund | `GET /authorizations`, `POST /authorizations/:id/capture`, `/void`, `/refund` | `authorizations`, `ledger_entries` | Wallets, Ledger | each action writes a double-entry pair summing to zero |
| 19 | Ledger with export | `GET /ledger`, `GET /ledger/export` | `ledger_entries` | `/app/ledger` | export downloads CSV; balance check job passes |
| 20 | Receipts: page, PDF, public token | `GET /decisions/:id/pdf`, `POST /decisions/:id/share`, `GET /receipts/:token`, `GET /receipts/:token/pdf` | `receipts`, `decisions` | `/receipt/:token`, decision detail | receipt opens logged out; hash stable |
| 21 | Decision explorer with filters | `GET /decisions`, `GET /decisions/:id`, `GET /decisions/stats`, `GET /decisions/stream` | `decisions` | `/app/decisions`, detail | 2,000 seeded decisions filter by outcome, agent, date |
| 22 | Live feed (SSE + polling) | `GET /decisions/stream` | `decisions` | `/app` | feed updates within 20 s; pause/resume works |
| 23 | Risk scoring | `domain/risk.ts` | `decisions.risk_score`, `risk_signals` | Approvals (risk pill), decision detail | 4 signals stored; inbox sorted by risk |
| 24 | Anomaly detection and incidents | `GET/POST /anomalies`, `POST /anomalies/scan`, `POST /anomalies/:id/resolve`, `GET/POST/PATCH /incidents` | `anomalies`, `incidents` | `/app/anomalies`, `/app/incidents` | seeded anomalies; scan raises new ones; resolve needs a note |
| 25 | Webhooks with retries and HMAC | `GET/POST/DELETE /webhooks`, `GET /outbox` | `webhooks_out`, `webhook_deliveries`, `outbox` | Settings → Webhooks | test delivery attempt is recorded and shown |
| 26 | Notifications | `GET /notifications`, `POST /notifications/read` | `notifications` | Bell menu | unread count decrements on read |
| 27 | Activity and audit trail | `GET /activity` | `audit_log` | `/app/activity` | every mutation writes actor, action, target, IP |
| 28 | Reports | `GET /reports/summary` | aggregates over `decisions`, `ledger_entries` | `/app/reports` | totals reconcile with ledger |
| 29 | Organisation settings | `GET/PUT /org`, `PUT /org/settings`, `GET /org/export`, `POST /org/reset-demo` | `organizations` | Settings → Organisation, Data | export downloads JSON; reset reseeds demo |
| 30 | Team management and invites | `GET /team`, `POST /team/invite`, `DELETE /team/:userId` | `memberships`, `invites` | Settings → Team | invite link works end to end |
| 31 | Merchant directory with deny list | `GET/POST /merchants`, `PATCH /merchants/:id` | `merchants` | `/app/merchants` | denied merchant declines in playground |
| 32 | Playground | `GET /playground`, `POST /playground/spend` | reads agents/mandates/merchants, writes decisions | `/app/playground` | presets produce approved, waiting and declined outcomes |
| 33 | Product film | `GET /videos`, `GET /videos/:id` (public), static `/media` | `videos` | Landing (right after the introduction) | mp4, poster, captions and chapters play in the browser |
| 34 | Landing page with interactive mandate | client-side `shared/policy` | none | `/` | slider changes flip PASS/REVIEW/FAIL with the real engine |
| 35 | Docs and guides | static pages | — | `/docs`, `/guides` | MCP config snippet matches the working server |
| 36 | Design system page | — | — | `/app/design-system` | every primitive rendered in states |
| 37 | Admin console | `GET /admin/overview`, `/organizations`, `/users`, `/merchants`, `/system`, `/watermark`, `POST /admin/jobs/:name/run` | all tables (read), `job_runs` | `/admin` | platform admin `admin@kosha.demo` sees all orgs |
| 38 | Scheduled jobs | `server/src/jobs/` | `jobs`, `job_runs` | Admin → jobs | approval expiry, anomaly scan, ledger check, webhook retry run and log |
| 39 | Health and readiness | `GET /api/health` | — | — | returns db status and version |
| 40 | Credits and watermark | `CREDIT` in `shared/src/credits.ts` | — | footer, rail, watermark, receipts, film, about | `pnpm check:credits` passes |
