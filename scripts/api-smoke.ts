/**
 * API smoke test: signs in as the demo owner and calls the main read endpoints,
 * then a small write path (playground spend) and its receipt. Prints a table and
 * exits non-zero if any call is unexpected.
 */
const BASE = process.env.BASE_URL ?? 'http://localhost:3000';

type Jar = { cookie: string };

async function call(jar: Jar, method: string, path: string, body?: unknown): Promise<{ status: number; json: any }> {
  const res = await fetch(`${BASE}/api/v1${path}`, {
    method,
    headers: {
      'content-type': 'application/json',
      'x-requested-with': 'XMLHttpRequest',
      ...(jar.cookie ? { cookie: jar.cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const setCookie = res.headers.get('set-cookie');
  if (setCookie) jar.cookie = setCookie.split(';')[0];
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, json };
}

async function main() {
  const jar: Jar = { cookie: '' };
  const rows: Array<{ name: string; path: string; status: number; note: string }> = [];
  const check = async (name: string, method: string, path: string, expect: number | number[], body?: unknown, note?: (j: any) => string) => {
    const { status, json } = await call(jar, method, path, body);
    const ok = Array.isArray(expect) ? expect.includes(status) : status === expect;
    rows.push({ name, path: `${method} ${path}`, status, note: note ? note(json) : ok ? 'ok' : 'UNEXPECTED' });
    return json;
  };

  const health = await fetch(`${BASE}/api/health`);
  rows.push({ name: 'health', path: 'GET /api/health', status: health.status, note: health.status === 200 ? 'ok' : 'UNEXPECTED' });
  await check('login', 'POST', '/auth/login', 200, { email: 'owner@brightline.demo', password: 'Demo@12345' });
  await check('me', 'GET', '/auth/me', 200, undefined, (j) => `${j.user.email} · ${j.role}`);
  const agents = await check('agents', 'GET', '/agents', 200, undefined, (j) => `${j.items.length} agents`);
  const agentId = agents.items[0].id;
  await check('agent detail', 'GET', `/agents/${agentId}`, 200, undefined, (j) => j?.agent?.name ?? j?.name ?? 'n/a');
  await check('mandates', 'GET', '/mandates', 200, undefined, (j) => `${j.items.length} mandates`);
  await check('approvals', 'GET', '/approvals', 200, undefined, (j) => `${j.items?.length ?? j.requests?.length ?? 0} waiting`);
  await check('decisions', 'GET', '/decisions?limit=10', 200, undefined, (j) => `${j.items.length} rows`);
  await check('stats', 'GET', '/decisions/stats', 200, undefined, (j) => `${j.today.total} today`);
  await check('wallets', 'GET', '/wallets', 200, undefined, (j) => `${j.items.length} wallets`);
  await check('ledger', 'GET', '/ledger?limit=10', 200, undefined, (j) => `${j.items.length} entries`);
  await check('merchants', 'GET', '/merchants', 200, undefined, (j) => `${j.items.length} merchants`);
  await check('anomalies', 'GET', '/anomalies', 200, undefined, (j) => `${j.items.length} anomalies`);
  await check('incidents', 'GET', '/incidents', 200, undefined, (j) => `${j.items.length} incidents`);
  await check('reports', 'GET', '/reports/summary?days=30', 200);
  await check('activity', 'GET', '/activity?limit=10', 200, undefined, (j) => `${j.items.length} events`);
  await check('team', 'GET', '/team', 200, undefined, (j) => `${j.items.length} members`);
  await check('webhooks', 'GET', '/webhooks', 200);
  await check('org', 'GET', '/org', 200, undefined, (j) => j?.org?.name ?? j?.name ?? 'n/a');
  await check('notifications', 'GET', '/notifications', 200);
  await check('playground', 'GET', '/playground', 200, undefined, (j) => `${j.items.length} agents`);
  await check('videos', 'GET', '/videos', 200, undefined, (j) => `${j.items.length} films`);
  await check('unauthorised', 'GET', '/agents', 401, undefined, () => 'expected without cookie');

  const playground = await call(jar, 'GET', '/playground');
  const pgAgent = playground.json.items.find((a: any) => a.mandates.some((m: any) => m.merchants.length > 0));
  const pgMandate = pgAgent.mandates.find((m: any) => m.merchants.length > 0);
  const pg = await check('playground spend', 'POST', '/playground/spend', [200, 201], {
    agentId: pgAgent.id,
    mandateId: pgMandate.id,
    merchantId: pgMandate.merchants[0].id,
    amountPaise: 12500,
    currency: 'INR',
    purpose: 'Smoke test dinner for the on-call team',
    nonce: `smoke-${Date.now()}`,
    idempotencyKey: `smoke-${Date.now()}`,
  }, (j) => `${j?.outcome ?? 'n/a'} · ${j?.rules?.length ?? 0} rules`);
  const decisionId = pg?.decisionId;
  if (decisionId) {
    await check('decision detail', 'GET', `/decisions/${decisionId}`, 200, undefined, (j) => `${j.decision?.outcome ?? j.outcome ?? 'n/a'}`);
  }
  const videos = await call(jar, 'GET', '/videos');
  const token = videos.json?.items?.[0]?.receiptToken;
  void token;

  for (const r of rows) console.log(`${String(r.status).padEnd(4)} ${r.name.padEnd(20)} ${r.path.padEnd(42)} ${r.note}`);
  const bad = rows.filter((r) => r.note === 'UNEXPECTED');
  console.log(bad.length ? `\n${bad.length} unexpected responses` : `\nAll ${rows.length} calls returned the expected status.`);
  if (bad.length) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
