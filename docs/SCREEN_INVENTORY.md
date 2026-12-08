# Screen inventory

Thirty-six routes: nine public/auth pages, twenty-four workspace screens, three detail pages and the platform admin console. Screenshots for each are in `qa/shots/` (desktop, 1280×800) and `qa/mobile/` (390×844 spot checks).

## Public

| Route | Purpose | Key content | Primary actions | Empty / error / loading |
| --- | --- | --- | --- | --- |
| `/` | Landing | Hero with live sample decision, product film (immediately after the introduction), problem, six-move pinned story, interactive mandate, developer surface, trust grid, FAQ, WhatsApp contact, footer | Try the demo, Start free, watch film, move caps | Film poster while the video loads; policy panel always renders |
| `/docs` | API and MCP reference | Auth, endpoints, error codes, MCP config, signing recipe, webhooks | Copy snippets | Static |
| `/guides` | Task guides | First agent, first mandate, approvals, incident runbook, receipt sharing | Links into the app | Static |
| `/privacy` | Privacy notice | What is stored, retention, simulation disclaimer | Contact | Static |
| `/terms` | Terms | Demo terms, simulation, acceptable use | Contact | Static |
| `/login` | Sign-in | Email/password, demo accounts, forgot link | Sign in | Inline field errors, submit spinner |
| `/signup` | Create workspace | Name, email, password, org name | Create | Validation errors |
| `/forgot-password` | Reset request | Email | Send link | Always "if the address exists" |
| `/reset-password/:token` | Set a new password | Password + confirm | Save | Invalid/expired token state |
| `/invite/:token` | Accept an invite | Invitee email, role, name/password | Join | Invalid invite state |
| `/receipt/:token` | Public receipt | Sentence, rule table, latency, hash, signature check, share/PDF | Download PDF | Unknown token → 404 page |
| `/404` | Not found | Explanation and links | Home | — |

## Workspace

All workspace screens share the rail, top bar (search, kill switch, notifications, theme, user), demo banner, vertical watermark and footer credit.

| Route | Purpose | Key content | Primary actions | States |
| --- | --- | --- | --- | --- |
| `/app` | Live operations | 4 KPIs (skeletons while loading), live decision feed with SSE/polling, volume chart, today-at-a-glance, receipt explainer | Pause/resume feed, open playground, open a decision | Feed skeleton, empty state, error with retry |
| `/app/approvals` | Approval inbox | Request amount, agent, merchant, purpose, "why it is here", usage bars, risk pill, expiry countdown, approve/decline | Approve, decline with reason, expire now | Empty inbox, policy link |
| `/app/agents` | Agent registry | Table of agents, status, risk tier, mandates, last token use | Register agent, freeze/unfreeze, issue token | Create dialog with key instructions |
| `/app/agents/:id` | Agent detail | Identity, public key fingerprint, tokens, mandates, recent decisions | Freeze, issue/revoke token | Token shown once |
| `/app/mandates` | Mandate list | Title, agent, status, caps, threshold, expiry | New mandate, open | Filter by status |
| `/app/mandates/new` | Mandate editor | Agent, purpose, merchant scope, caps, approval threshold, hours, expiry, step-up | Save draft, sign | Validation per field |
| `/app/mandates/:id` | Mandate detail | Rules, signed credential, versions, change requests, usage | Revoke, export credential, approve change | Revoked/expired banner |
| `/app/decisions` | Decision explorer | Filters (outcome, agent, date), table with amount, merchant, agent, risk, latency | Open, export | Filtered empty state |
| `/app/decisions/:id` | Decision detail | Rule-by-rule table, risk signals, approval step, ledger rows, receipt link/PDF | Share, download PDF, refund/void where allowed | Pending approval variant |
| `/app/wallets` | Wallets and cards | Balance, held, available, funding account, instruments | Fund, issue card, close card | Simulation labels |
| `/app/ledger` | Ledger | Double-entry rows, account filter, running totals, balance check | Export CSV | Empty filter state |
| `/app/merchants` | Merchant directory | Name, category, allow/deny state, decisions count | Add merchant, toggle deny | — |
| `/app/anomalies` | Anomaly queue | Signal, severity, linked decisions, status | Scan now, resolve | Empty queue |
| `/app/incidents` | Incidents | Title, severity, linked decisions, timeline | Open, update, resolve with note | Empty |
| `/app/playground` | Spend playground | Agent → mandate → merchant selects, amount, purpose, presets | Send request, view decision | Result panel: approved/waiting/declined with rules |
| `/app/reports` | Reports | Spend by agent, merchant, category, outcome; approval time; anomaly trend | Change period, export | Loading skeleton |
| `/app/activity` | Audit trail | Actor, action, target, IP, time | Filter | Empty filter |
| `/app/design-system` | Living style guide | Colour, type, buttons, inputs, badges, rules, seals, dialogs, tables | — | Every state rendered |
| `/app/about` | Product and credits | What Kosha is, simulation, mydesignnexus credit, WhatsApp | Contact | — |
| `/app/settings/organisation` | Org profile | Name, timezone, currency, approval defaults | Save | Saved toast |
| `/app/settings/approvals` | Approval policy | Threshold defaults, expiry hours, four-eyes | Save | — |
| `/app/settings/team` | Team | Members, roles, approval limits, pending invites | Invite, remove | Invite link dialog |
| `/app/settings/webhooks` | Webhooks | Endpoint, events, secret, delivery attempts | Add, test, delete | Attempt table |
| `/app/settings/account` | Account | Name, email, password, theme | Save, change password | — |
| `/app/settings/data` | Data | Export workspace JSON, reset demo data | Export, reset (typed confirmation) | Progress |

## Admin

| Route | Purpose | Key content | Actions |
| --- | --- | --- | --- |
| `/admin` | Platform console (platform admins only) | Organisations, users, merchants, system health, jobs, watermark check | Run job, inspect org |

## Screen-level conventions

- Every table has a header, a count, and an empty state that names the next action.
- Every destructive action opens a dialog that states the consequence and asks for confirmation; freeze and reset ask for a typed word.
- Every money figure uses tabular numerals and the ₹ formatter; every status is a word + icon + colour.
- Every screen carries the mydesignnexus watermark and footer credit.
