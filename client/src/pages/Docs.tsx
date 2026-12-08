/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { Link } from 'react-router-dom';
import { ArrowRight, KeyRound, Terminal } from 'lucide-react';
import { PublicLayout } from '@/components/PublicLayout';
import { Button } from '@/components/ui/core';
import { Credit } from '@/components/ui/domain';

const SECTIONS = [
  ['overview', 'Overview'],
  ['quickstart', 'Quick start'],
  ['mcp', 'MCP server'],
  ['agent-api', 'Agent REST API'],
  ['signing', 'Request signing'],
  ['rest', 'Operator API'],
  ['receipts', 'Receipts and hashes'],
  ['webhooks', 'Webhooks'],
  ['errors', 'Errors and limits'],
  ['demo-agent', 'Demo agent'],
];

export default function Docs() {
  return (
    <PublicLayout>
      <div className="page-wrap py-10">
        <div className="grid gap-10 lg:grid-cols-[220px_1fr]">
          <aside className="hidden lg:block">
            <nav className="sticky top-24 flex flex-col gap-1" aria-label="Documentation">
              {SECTIONS.map(([id, label]) => <a key={id} href={`#${id}`} className="rounded-md px-3 py-1.5 text-body-sm text-ink-2 hover:bg-surface-2 hover:text-ink">{label}</a>)}
            </nav>
          </aside>
          <article className="min-w-0">
            <p className="text-label uppercase tracking-wide text-primary">Developers</p>
            <h1 className="mt-1 text-display text-ink">API and MCP documentation</h1>
            <p className="mt-3 max-w-[62ch] text-body text-ink-2">Everything an agent needs to ask for money, and everything an operator needs to answer. All amounts are integer paise.</p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link to="/app/playground"><Button variant="primary">Try the playground <ArrowRight className="h-4 w-4" /></Button></Link>
              <a href="#demo-agent"><Button>Run the demo agent</Button></a>
            </div>

            <Section id="overview" title="Overview">
              <P>Kosha exposes two interfaces. Agents use the MCP server at <code>/mcp</code> or the REST API under <code>/api/v1/agent</code> with a bearer token. Operators use the dashboard, or the REST API under <code>/api/v1</code> with a session cookie.</P>
              <P>An agent token is scoped to <code>read_mandates</code>, <code>request_spend</code> and <code>read_receipts</code>. The token is shown once and stored as a SHA-256 hash; revoke it from the agent page.</P>
              <H>Money</H>
              <P>Amounts are integers in the smallest unit (paise for INR). Never send floats. <code>₹4,850.00</code> is <code>485000</code>.</P>
              <H>Channels</H>
              <P>Every request records a channel: <code>playground</code>, <code>rest</code> or <code>mcp</code>. Channels do not change the rules.</P>
            </Section>

            <Section id="quickstart" title="Quick start">
              <Code>{`# 1. Create an agent in the dashboard (Agents → New agent)
#    Copy the ksa_… token it shows once.

# 2. Check the connection
curl -s https://your-kosha.example/api/v1/agent/me \\
  -H "Authorization: Bearer ksa_live_traveldesk_…"

# 3. Ask for money
curl -s -X POST https://your-kosha.example/api/v1/agent/spend-requests \\
  -H "Authorization: Bearer ksa_live_traveldesk_…" \\
  -H "Content-Type: application/json" \\
  -H "Idempotency-Key: trip-2026-11-18-flight-1" \\
  -d '{
    "mandateId": 12,
    "merchantId": 34,
    "amountPaise": 485000,
    "currency": "INR",
    "purpose": "Flight BLR→BOM for the offsite"
  }'`}</Code>
              <P>The response is a decision: <code>approved</code>, <code>declined</code> or <code>needs_approval</code>, with a sentence, the evaluated rules and a receipt token.</P>
            </Section>

            <Section id="mcp" title="MCP server">
              <P>Kosha speaks the Model Context Protocol over Streamable HTTP (stateless). Point any MCP client at the URL with the token in the authorization header.</P>
              <Code>{`{
  "mcpServers": {
    "kosha": {
      "type": "http",
      "url": "https://your-kosha.example/mcp",
      "headers": { "Authorization": "Bearer ksa_live_traveldesk_…" }
    }
  }
}`}</Code>
              <H>Tools</H>
              <Table
                head={['Tool', 'Arguments', 'What it does']}
                rows={[
                  ['list_my_mandates', '—', 'Lists this agent’s mandates with signed status, version and the current rules.'],
                  ['check_spend', 'mandateId, merchantId, amountPaise, currency, purpose', 'Dry-run: evaluates the policy without recording a decision or moving money.'],
                  ['request_spend', 'same as check_spend, plus cart, nonce, idempotencyKey', 'Records a spend request, decides it, places a hold on approval and returns the decision.'],
                  ['get_decision', 'decisionId', 'Returns the decision, its rules and its receipt token.'],
                  ['get_receipt', 'decisionId', 'Returns the public receipt payload.'],
                  ['list_my_transactions', 'limit?', 'Recent decisions for this agent.'],
                  ['request_mandate_change', 'mandateId, note', 'Files a change request for an operator to review.'],
                ]}
              />
            </Section>

            <Section id="agent-api" title="Agent REST API">
              <Table
                head={['Method and path', 'Purpose']}
                rows={[
                  ['GET /api/v1/agent/me', 'The agent behind the token and its scopes.'],
                  ['GET /api/v1/agent/mandates', 'Active and draft mandates for this agent.'],
                  ['POST /api/v1/agent/spend-requests', 'Record and decide a spend request.'],
                  ['GET /api/v1/agent/decisions/:id', 'One decision.'],
                  ['GET /api/v1/agent/decisions', 'Recent decisions.'],
                  ['GET /api/v1/agent/transactions', 'Ledger movements touching this agent.'],
                  ['POST /api/v1/agent/mandate-change-requests', 'Ask for a mandate change.'],
                ]}
              />
              <P>Send <code>Idempotency-Key</code> on every spend request. Replaying the same key returns the original decision instead of charging twice. A repeated <code>nonce</code> with a different key is rejected as a replay.</P>
            </Section>

            <Section id="signing" title="Request signing">
              <P>Production agents should register an EC P-256 public key (JWK) on the agent. Then every spend request must carry a detached ES256 signature over the canonical JSON of the payload with <code>signature</code> removed, plus a <code>nonce</code> and an ISO-8601 <code>timestamp</code>.</P>
              <Code>{`const payload = { mandateId, merchantId, amountPaise, currency, purpose, nonce, timestamp, idempotencyKey };
const canonical = JSON.stringify(payload); // keys sorted, no whitespace
const signature = sign(canonical, privateKey); // ES256, base64url
await requestSpend({ ...payload, signature });`}</Code>
              <P>Kosha verifies the signature, rejects timestamps older than five minutes, rejects reused nonces and applies the idempotency key. Playground requests are signed by your session instead.</P>
            </Section>

            <Section id="rest" title="Operator API">
              <P>Session-authenticated routes. All writes require the header <code>X-Requested-With: XMLHttpRequest</code> and, for sensitive actions, a step-up password.</P>
              <Table
                head={['Area', 'Routes']}
                rows={[
                  ['Auth', 'POST /auth/login · POST /auth/signup · GET /auth/me · POST /auth/step-up · POST /auth/forgot-password · POST /auth/reset-password · POST /auth/logout'],
                  ['Agents', 'GET/POST /agents · GET/PATCH /agents/:id · POST /agents/:id/tokens · POST /agents/:id/freeze · POST /agents/:id/unfreeze · POST /agents/freeze-all'],
                  ['Mandates', 'GET/POST /mandates · GET/PUT /mandates/:id · POST /mandates/:id/sign · POST /mandates/:id/revoke · GET /mandates/:id/credential'],
                  ['Decisions', 'GET /decisions · GET /decisions/stats · GET /decisions/:id · POST /decisions/:id/share · GET /decisions/:id/pdf · GET /decisions/stream (SSE)'],
                  ['Money', 'GET /wallets · POST /wallets/:id/fund · POST /instruments · GET /authorizations · POST /authorizations/:id/capture|refund|void · GET /ledger · GET /ledger/export'],
                  ['Approvals', 'GET /approvals · POST /approvals/:id/act · POST /approvals/expire-now'],
                  ['Merchants', 'GET/POST /merchants · PATCH /merchants/:id'],
                  ['Operations', 'GET /org · PUT /org · GET/POST /team · POST /webhooks · GET /reports/summary · GET /activity · GET /anomalies · GET /incidents'],
                  ['Public', 'GET /receipts/:token · GET /receipts/:token/pdf · GET /videos'],
                ]}
              />
            </Section>

            <Section id="receipts" title="Receipts and hashes">
              <P>A receipt is generated for every decision. The public link contains no secrets and can be shared with a merchant or an auditor. The decision hash is a SHA-256 over the canonical decision content: request, merchant, agent, mandate version, outcome and the full rules array.</P>
              <P>If someone edits a receipt, the hash no longer matches. PDFs carry the same hash and the organisation watermark.</P>
            </Section>

            <Section id="webhooks" title="Webhooks">
              <P>Add an endpoint in Settings → Webhooks and choose events: <code>decision</code>, <code>approval</code>, <code>freeze</code>, <code>expiry</code>. Deliveries are JSON and retried on failure.</P>
              <Code>{`X-Kosha-Signature: t=1763464800,v1=9f3a… // HMAC-SHA256 of "<t>.<raw body>"`}</Code>
            </Section>

            <Section id="errors" title="Errors and limits">
              <Table
                head={['HTTP', 'Code', 'Meaning']}
                rows={[
                  ['401', 'signature_required / bad_signature', 'The agent must sign this request.'],
                  ['401', 'timestamp_stale', 'The signed timestamp is older than five minutes.'],
                  ['403', 'forbidden', 'The token lacks the scope, or the user lacks the permission.'],
                  ['409', 'nonce_replayed', 'This nonce has already been used.'],
                  ['409', 'mandate_revoked', 'The mandate cannot accept new spend.'],
                  ['422', 'validation_error', 'A field is missing or invalid.'],
                  ['429', 'rate_limited', 'Too many requests. Retry after the given seconds.'],
                ]}
              />
              <P>Public endpoints are rate limited per IP. Decision requests are rate limited per agent token.</P>
            </Section>

            <Section id="demo-agent" title="Demo agent">
              <P>The repository includes a working MCP client that uses the seeded TravelDesk Agent token and its private key to sign a spend request.</P>
              <Code>{`cd examples
pnpm install
pnpm demo
# prints the mandates, a dry run, a signed spend request,
# the decision and the receipt link`}</Code>
              <P>Sign in as <code>owner@brightline.demo</code> with password <code>Demo@12345</code>, open <strong>Playground</strong> for a no-code version, or watch the <Link to="/#film" className="text-primary underline">product film</Link>.</P>
            </Section>

            <div className="mt-8 flex items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4">
              <div className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" /><p className="text-body-sm text-ink">Need an agent identity? <Link to="/signup" className="font-semibold text-primary">Create an organisation</Link> and register your first agent.</p></div>
              <Link to="/app"><Button size="sm"><Terminal className="h-4 w-4" /> Open workspace</Button></Link>
            </div>
            <div className="mt-6 border-t border-line pt-4"><Credit /></div>
          </article>
        </div>
      </div>
    </PublicLayout>
  );
}

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mt-8 scroll-mt-24">
      <h2 className="text-h2 text-ink">{title}</h2>
      <div className="docs-prose mt-2 flex flex-col gap-3 text-body text-ink-2">{children}</div>
    </section>
  );
}
function P({ children }: { children: React.ReactNode }) {
  return <p className="leading-relaxed">{children}</p>;
}
function H({ children }: { children: React.ReactNode }) {
  return <h3 className="mt-2 text-h3 text-ink">{children}</h3>;
}
function Code({ children }: { children: string }) {
  return <pre className="overflow-x-auto rounded-lg border border-line bg-ink px-4 py-3 font-mono text-[12px] leading-relaxed text-paper"><code>{children}</code></pre>;
}
function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-surface">
      <table className="w-full min-w-[520px] text-left text-body-sm">
        <thead className="bg-surface-2 text-label uppercase tracking-[0.06em] text-ink-2"><tr>{head.map((h) => <th key={h} className="px-4 py-2.5">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-t border-line align-top">{r.map((c, j) => <td key={j} className={`px-4 py-2.5 ${j === 0 ? 'font-mono text-[12px] text-ink' : 'text-ink-2'}`}>{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}
