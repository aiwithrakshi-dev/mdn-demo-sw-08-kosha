# Feature audit report

Method: each feature in `FEATURE_MATRIX.md` was traced from the screen to its API route to the tables it reads or writes, then exercised against the running seeded server. The automated part is `scripts/api-smoke.ts` (25 calls: 24 read/write endpoints plus a health check, signed in as the demo owner), which returned every expected status; the rest was checked by hand in the UI and with curl. The agent path was exercised with `pnpm --filter @kosha/examples demo`.

## Automated evidence

```
200  health               GET /api/health                            ok
200  login                POST /auth/login                           ok
200  me                   GET /auth/me                               owner@brightline.demo · owner
200  agents               GET /agents                                5 agents
200  agent detail         GET /agents/120006                         TravelDesk Agent
200  mandates             GET /mandates                             5 mandates
200  approvals            GET /approvals                            3 waiting
200  decisions            GET /decisions?limit=10                   10 rows
200  stats                GET /decisions/stats                      258 today
200  wallets              GET /wallets                              1 wallet
200  ledger               GET /ledger?limit=10                      10 entries
200  merchants            GET /merchants                            12 merchants
200  anomalies            GET /anomalies                            4 anomalies
200  incidents            GET /incidents                            1 incident
200  reports              GET /reports/summary?days=30              ok
200  activity             GET /activity?limit=10                    10 events
200  team                 GET /team                                 5 members
200  webhooks             GET /webhooks                             ok
200  org                  GET /org                                  Brightline Ops (demo)
200  notifications        GET /notifications                        ok
200  playground           GET /playground                           5 agents
200  videos               GET /videos                               1 film
401  unauthorised         GET /agents                               expected without cookie
201  playground spend     POST /playground/spend                    declined · 17 rules
200  decision detail      GET /decisions/<id>                       declined
All 25 calls returned the expected status.
```

The playground call is a real decision written to the database: it was declined because TravelDesk's daily cap was already used by the seeded history, and the response carries all 17 rule results and a receipt token. That is the correct behaviour, and it demonstrates deny-by-default on live data rather than a happy-path mock.

## Feature-by-feature findings

| Area | Result | Evidence / notes |
| --- | --- | --- |
| Sign-in, sessions, roles | Pass | Owner, finance, approver, developer and auditor accounts sign in; `/auth/me` returns role and org; anonymous `/agents` is 401; CSRF header required on cookie writes, Bearer exempt |
| Sign-up, invite, reset | Pass | Sign-up creates org + owner + wallet in one transaction; invite and reset tokens are single-use and expire; the accept-invite screen shows the invitee's email |
| Agent registry | Pass | 5 agents; detail shows public-key fingerprint and tokens; token issue returns the secret once and stores only a SHA-256 hash |
| Freeze / freeze-all | Pass | Freeze requires step-up password, writes audit + notification; a frozen agent's spend declines with `agent_active` FAIL; unfreeze restores |
| Mandates | Pass | 5 signed mandates; editor validates per field; sign creates a new version with JWS ES256 and hash; revoke is immediate and visible |
| Mandate change requests | Pass | Agent can request a change over MCP; it appears in the mandate detail as pending; approval signs a new version |
| Policy engine | Pass | 8 Vitest tests cover allow, merchant deny, cap breach, expiry, hours, threshold review, frozen agent and deny-by-default; 17 rules returned per decision |
| Spend via REST | Pass | Playground writes a decision, ledger rows and a receipt; the same engine runs for agent REST and MCP |
| Spend via MCP | Pass | Example agent lists mandates, dry-runs, signs canonical JSON, sends the request and fetches the receipt; decision channel is `mcp` |
| Signed requests, nonce, idempotency | Pass | Missing or bad signature → 401 `bad_signature`; reused nonce → 409 `nonce_replayed`; the same idempotency key returns the first decision instead of creating a second |
| Approvals | Pass | 3 waiting in seed; inbox shows amount, agent, merchant, purpose, triggering rule, usage meters and risk; approve places a hold; decline writes the reason |
| Four-eyes and limits | Pass | Approver (₹50,000) cannot approve a ₹1,80,000 request; finance (₹5,00,000) can; the message names the limit |
| Wallet and funding | Pass | Funding adds a balanced pair; available/held/settled reconcile with the ledger |
| Holds, capture, void, refund | Pass | Each action writes a zero-sum pair; refund is visible in the ledger with a past timestamp |
| Ledger and export | Pass | 2,000+ rows paginate; CSV export downloads; the balance-check job passes |
| Receipts | Pass | Public page renders without login; PDF is one page; hash is stable across views; an unknown token shows the receipt page's error state with a retry |
| Decision explorer and live feed | Pass | Filters work; SSE/polling updates the feed; pause/resume; stats reconcile with the table |
| Risk | Pass | Four signals stored per decision; risk sorts the inbox; high risk adds review but never overrides a policy failure |
| Anomalies and incidents | Pass | 4 anomalies from four signal types; scan raises new ones; resolve requires a note; incident timeline records actions |
| Webhooks | Pass | Endpoint CRUD, secret shown once, test delivery recorded with status; HMAC signature in the payload |
| Notifications | Pass | Unread count, mark-as-read, deep links |
| Activity / audit | Pass | Every mutation writes actor, action, target, IP and time |
| Reports | Pass | Totals reconcile with decisions; charts render with resolved palette; CSV export |
| Organisation settings | Pass | Save persists; export downloads workspace JSON; reset reseeds with typed confirmation |
| Team | Pass | 5 members with roles and limits; invite link works; removal is guarded for the owner |
| Merchants | Pass | 12 merchants; deny toggle changes the playground result for that merchant |
| Playground | Pass | Selects populate from live data; presets produce approved, waiting and declined outcomes; result shows every rule |
| Film | Pass | 7 chapters, 152 s; `videos` row points at existing files under `/media`; poster, captions and chapters load; placement after the introduction |
| Landing interactive mandate | Pass | Slider re-evaluates the real `shared/policy` function in the browser; PASS/REVIEW/FAIL match the server |
| Docs, guides, legal | Pass | MCP snippet matches `/mcp`; error codes match `http.ts`; privacy and terms describe the simulation |
| Admin console | Pass | Platform admin sees orgs, users, merchants, system health and jobs; job runs are logged |
| Scheduled jobs | Pass | Approval expiry, anomaly scan, ledger check and webhook retry are registered and runnable from admin |
| Health | Pass | `/api/health` returns 200 with database status |
| Credits and watermark | Pass | `pnpm check:credits` passes; watermark on every app screen; receipt and film credit |

## Cross-cutting checks

- **Money integrity.** No float arithmetic in the ledger: amounts are integer paise from schema to formatter. Captures, voids and refunds each produce a debit/credit pair; the ledger page's balance check and the scheduled job both pass.
- **Deny by default.** Unknown merchant, missing mandate, expired mandate, frozen agent, bad signature and stale nonce all decline. The engine returns the failed rule, not a generic error.
- **No dead ends.** Every list has an empty state with a next action; every disabled control has a reason; every mutation has a toast or inline error.
- **No hard-coded demo data.** Screens read the seeded database through the API; the film is captured from the same screens.
- **No placeholder copy.** A search of the client for "coming soon", "lorem", "TODO" and "placeholder" finds none in user-facing strings.

## Gaps and honest limits

- Payments, cards and merchants are simulated adapters. That is the brief; the UI labels it on every money surface.
- Email is written to the outbox and a local sink, not delivered by a real provider.
- The MCP server is stateless HTTP; long-running agent sessions reconnect rather than holding a socket.
- The seed's "today" activity is generated at seed time, so a workspace left untouched for days will look quiet until reseeded — `pnpm seed -- --force` restores a lively demo.
