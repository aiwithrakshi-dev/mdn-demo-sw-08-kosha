# Decision log

Every entry records what was chosen, what else was considered, and why. The brief's constraints (simulated money, deny-by-default, integer paise, no placeholders) were treated as fixed requirements, not options.

## D1 — One Express process serves the API, MCP and the client

**Chosen:** a single Node/Express/TypeScript process on port 3000. `/api/v1/*` for the product API, `/mcp` for the MCP Streamable HTTP transport, `/media/*` for the film, and the React app (Vite middleware in development, `dist` in production).

**Alternatives:** separate API and static hosting; a serverless function per route.

**Why:** one origin removes CORS, keeps the HttpOnly session cookie simple, lets receipts and the film share a link format, and makes the Docker image a single artifact. Serverless was rejected because the MCP transport and PDF receipts need a long-lived process and a local Chromium.

## D2 — Manus-managed MySQL through Drizzle, migrations on boot

**Chosen:** MySQL with Drizzle ORM, SQL migrations in `drizzle/`, applied at startup by `server/src/db/migrate.ts`.

**Alternatives:** SQLite (simple but not the managed database the platform provides), Prisma (heavier runtime, another engine).

**Why:** Drizzle keeps SQL visible, the schema in TypeScript and the migration diff reviewable. Applying migrations on boot means a fresh environment is always consistent. Connection pooling is warmed (`WARM_CONNECTIONS=6`, every 30 s) because the managed database adds noticeable per-connection latency; idle connections are kept open (`idleTimeout: 0`) to avoid paying that cost per request.

## D3 — Money as integer paise, never floats

**Chosen:** every amount is an `INTEGER` paise column and a `number` in code; formatting happens only at the edge (`formatPaise`). Input parsing accepts ₹ text with Indian digit grouping and converts once.

**Why:** the brief requires it, and it removes rounding classes of bug from the ledger. A unit test asserts that ₹1,84,000.50 survives a format/parse round trip.

## D4 — A pure, deterministic policy engine in `shared/`

**Chosen:** `shared/src/policy.ts` exports a pure function that takes the mandate rules, the agent, the merchant and the request, and returns every rule with its input, limit and PASS/FAIL/REVIEW result plus an overall outcome. It has no database or clock access beyond values passed in.

**Why:** the same function runs in the playground (client-side preview), the API, the MCP server and the tests. Deny-by-default is a property of the function, not of a route: an unknown merchant, a missing rule or an expired mandate fails closed. Eight Vitest tests pin the behaviour.

## D5 — Decisions are immutable records, not statuses on a request

**Chosen:** a `spend_requests` row keeps what the agent asked for; a `decisions` row keeps the verdict, every rule result, the risk score, the latency and the engine version; `approvals` rows track the human step; `authorizations` track the money movement (hold → capture or void).

**Why:** auditability. Changing an approval never rewrites the original decision; a new decision is appended. Receipts are built from these rows and their SHA-256 hash is stable.

## D6 — Mandates are signed, versioned W3C-style credentials

**Chosen:** each mandate version is canonical JSON, signed with the operator's ECDSA P-256 key (JWS, ES256) and hashed. Editing a mandate creates a new version; the old version stays for audit. Agents can request a change; a human signs it.

**Alternatives:** server-side HMAC (no third-party verification), mutable rule rows (no history).

**Why:** a finance team can hand the signed credential to an auditor or a partner who can verify it without trusting Kosha. Versioning makes "what was allowed at the time" answerable.

## D7 — Agent authentication: scoped tokens, signed spend requests, optional dry run

**Chosen:** agent tokens (`ksa_live_…`, hashed at rest, shown once) carry scopes. Spend requests must include a nonce, a timestamp, an idempotency key and — for keys registered with a public key — an ES256 signature over canonical JSON of the request. `check_spend` is a dry run that does not move money.

**Why:** tokens alone are bearer credentials; signing ties a request to the key the agent registered. Idempotency keys make retries safe, which matters over MCP where transports reconnect.

## D8 — Approval thresholds are per mandate, with role limits

**Chosen:** each mandate has an approval threshold; anything at or above it becomes `waiting`. Users have approval limits (finance ₹5,00,000, approver ₹50,000) and four-eyes applies above them. Approvals expire (default 24 h) through a scheduled job and an on-demand "expire now".

**Why:** it separates "the policy allowed this" from "a person must still say yes", which is the product's central idea. Expiry prevents a stale queue from being rubber-stamped.

## D9 — Double-entry ledger with holds

**Chosen:** four accounts per org — `wallet_available`, `wallet_held`, `merchant_settlement`, `funding_source`. Every movement is a pair of rows summing to zero in the same transaction; a nightly job asserts the balance.

**Why:** a simulated wallet still has to behave like a ledger, or the refunds, voids and captures have no meaning. Balance assertions catch bugs that a "balance column" would hide.

## D10 — Risk scoring as four explainable signals

**Chosen:** amount vs history, velocity, new merchant, unusual hour — each 0–25, summed to 0–100, stored on the decision with its signals. Risk never overrides a policy failure; it only adds friction (review) and sorts the inbox.

**Why:** an opaque score would contradict the "receipt explains the decision" promise. Four SQL aggregates computed in one `Promise.all` keep it fast.

## D11 — Receipts: a public token, a PDF, a hash

**Chosen:** each decision gets a receipt row with a random token. `/receipt/:token` renders the receipt without login; `/api/v1/receipts/:token/pdf` renders a one-page PDF with headless Chromium. The receipt shows the sentence, the rule table, latency, the SHA-256 hash and whether the mandate signature verified.

**Why:** the person who needs the explanation is often outside the workspace (a supplier, an auditor). Public-by-token with an unguessable token is the smallest safe exposure.

## D12 — MCP over Streamable HTTP at `/mcp`, stateless

**Chosen:** the official `@modelcontextprotocol/sdk` with `StreamableHTTPServerTransport` in stateless mode; agent tokens in the `Authorization` header; seven tools (`list_my_mandates`, `check_spend`, `request_spend`, `get_decision`, `get_receipt`, `list_my_transactions`, `request_mandate_change`).

**Alternatives:** stdio server (cannot be hosted for many agents), SSE (older transport).

**Why:** stateless HTTP fits a horizontally scaled deployment and needs no session store. The example agent in `examples/agent-demo.ts` exercises the same code path as the API.

## D13 — Kill switch at three levels

**Chosen:** freeze one agent, freeze all agents in the org, and decline every waiting approval. All three require a step-up password check and write an audit entry; the UI is a two-step dialog with a typed confirmation.

**Why:** an incident needs a fast, unambiguous stop. Step-up stops a stolen session from freezing a competitor's workspace by accident.

## D14 — Anomalies and incidents are separate records

**Chosen:** the anomaly scanner (scheduled + on demand) raises anomalies from rules (amount spike, velocity, new merchant, off-hours). A person can open an incident, attach decisions and resolve it with a note.

**Why:** anomalies are signals, incidents are commitments. Merging them makes the "open anomalies" KPI meaningless.

## D15 — Webhooks are signed, retried and visible

**Chosen:** outbound webhooks (`decision.created`, `approval.*`, `agent.frozen`, …) are queued in `webhook_deliveries`, signed with HMAC-SHA256, retried with backoff, and every attempt is shown in Settings → Webhooks. A local sink in development receives them.

**Why:** integrations fail; the product should show the failure rather than hide it. Signing lets the receiver verify the payload.

## D16 — The product film is generated from the real app, not stock footage

**Chosen:** `scripts/film-shots.ts` signs in and captures the real screens; `film/build.ts` composes seven chapters in 1920×1080 with GSAP-style motion via ffmpeg; narration is six Manus TTS clips (Charon, en-IN) timed to the picture; captions and a transcript are generated from the same timing file.

**Why:** a film that shows mock screens would contradict "no hard-coded demo data". Building it from the seeded workspace means every number on screen is real. ffmpeg quirks (drawtext drops text after multibyte characters; newlines in captions) were handled with ASCII helpers and single-line captions.

## D17 — Design tokens, enforced

**Chosen:** all colours live in `client/src/styles/tokens.css` and are mapped in `client/tailwind.config.ts`; `scripts/lint-design.ts` fails the build on raw hex or `rgb()` in components. A deliberately dark panel (terminal mock, code sample) uses the `.panel-dark` class, which redefines the local variables so it stays dark in both themes.

**Why:** a consistent palette is easy to claim and hard to keep; the lint makes it a check, not a habit.

## D18 — tailwind-merge is taught the custom type scale

**Chosen:** `client/src/lib/cn.ts` calls `extendTailwindMerge` with the custom font-size keys (`display`, `h1`…`hero-film`).

**Why found:** without it, `text-body-sm text-ink` was merged as two colours and the size class was dropped, so body text silently rendered at the browser default. The fix restores the intended 13/15 px rhythm everywhere `cn()` is used.

## D19 — Credits are a product surface, not a footer line

**Chosen:** the mydesignnexus credit appears in the public footer, the app rail, a vertical right-edge watermark on every app screen, every receipt, the film watermark and end card, the landing contact block, `/app/about`, `humans.txt`, package metadata and the README. `scripts/check-credits.ts` fails if any surface loses the name, the WhatsApp number or the website.

**Why:** the brief asks for it everywhere; a check keeps "everywhere" true after future edits.

## D20 — Deployment: Docker image, static build, health check

**Chosen:** a multi-stage Dockerfile builds the client and bundles the server with esbuild to `dist/index.js`; the container exposes 3000 and `/api/health`. The same build runs locally with `pnpm build && pnpm start`.

**Why:** production readiness should be reproducible outside the development sandbox. The esbuild bundle avoids shipping the TypeScript toolchain to the runtime image.

## D21 — Seed replays the policy engine instead of inventing outcomes

**Chosen:** the seed generates 2,000 candidate requests per agent, sorts them by time and checks each against that agent's per-transaction, daily, weekly and monthly caps, total ceiling, allowed hours and approval threshold. Requests that would breach a cap are mostly skipped (a well-behaved agent does not keep asking) and occasionally recorded as declines. A reserve under each cap keeps the live MCP demo approvable.

**Why:** the first seed assigned outcomes randomly, which let recorded usage exceed the caps shown on screen and made the hero MCP demo fail for a reason a policy-checked agent could never produce. Replaying the rules means the dashboard, cap bars, inbox and film all agree, and TravelDesk uses the brief's own numbers (₹60,000 per trip, ₹3,00,000 a month, approval above ₹25,000).

## D22 — Approvals require step-up on the server

**Chosen:** `POST /approvals/:id/act` calls `requireStepUp` for every approve action (and for any action carrying a password). A 10-minute window then covers the next decisions.

**Why:** the UI already asked for the password, but the API accepted an approve without it. Moving the requirement to the server closes that gap and matches the checklist's "large approvals ask for the password again".

## D23 — One tempo factor for narration and both caption tracks

**Chosen:** narration is played at 1.25× to fit the 100–130 s brief; the burned-in captions and the WebVTT track both divide cue times by the same factor before adding the lead-in.

**Why:** the VTT track initially kept unscaled cue times, so captions ran up to five seconds late and crossed chapter boundaries. `film/verify-sync.ts` now asserts that no cue crosses a chapter, and the build applies one shared constant.

## D24 — Raw three.js instead of React Three Fiber for the vault gate

**Chosen:** the vault scene is built directly with three.js in a `useEffect` (instanced tokens, one dial group, pointer tilt, render only while visible, full disposal on unmount).

**Why:** with React Three Fiber the lazy 3D chunk was 222 KB gzip, above the 200 KB budget. Rendering directly brings it to 120 KB gzip while keeping the same scene, the same reduced-motion and WebGL fallbacks, and no change to the rest of the app.
