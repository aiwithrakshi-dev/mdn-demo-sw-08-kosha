/*
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * Load test for the decision path (Section 20, item 4). It signs in as the demo
 * owner, reads the playground catalogue once, then sends spend requests that run
 * through the same policy engine as agent and MCP traffic.
 *
 * Run against a seeded, deployed app:
 *   k6 run -e BASE_URL=https://your-app.example load/decisions.js
 *
 * Thresholds encode the brief: 95 % of requests under 100 ms, 99 % under 250 ms.
 * Raise RATE carefully: the demo agent has daily caps, so most requests will be
 * declined once the cap is reached (declines still exercise the full engine).
 */
import http from 'k6/http';
import { check } from 'k6';

const BASE = __ENV.BASE_URL || 'http://localhost:3000';
const RATE = Number(__ENV.RATE || 50);

export const options = {
  scenarios: {
    decisions: {
      executor: 'constant-arrival-rate',
      rate: RATE,
      timeUnit: '1s',
      duration: __ENV.DURATION || '60s',
      preAllocatedVUs: 50,
      maxVUs: 200,
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<100', 'p(99)<250'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
};

const headers = { 'content-type': 'application/json', 'x-requested-with': 'XMLHttpRequest' };

export function setup() {
  const jar = http.cookieJar();
  const login = http.post(`${BASE}/api/v1/auth/login`, JSON.stringify({ email: 'owner@brightline.demo', password: 'Demo@12345' }), { headers });
  if (login.status !== 200) throw new Error(`login failed: ${login.status} ${login.body}`);
  const sid = Object.values(jar.cookiesForURL(`${BASE}/api/v1`))
    .flat()
    .find((c) => c.name === 'ks_session');
  if (!sid) throw new Error('no session cookie returned');
  const cookie = `ks_session=${sid.value}`;

  const catalogue = http.get(`${BASE}/api/v1/playground`, { headers: { ...headers, cookie } });
  if (catalogue.status !== 200) throw new Error(`playground catalogue failed: ${catalogue.status}`);
  const items = catalogue.json('items') || [];
  for (const agent of items) {
    const mandate = (agent.mandates || []).find((m) => m.status === 'active' && (m.merchants || []).length > 0);
    if (mandate) {
      return { cookie, agentId: agent.id, mandateId: mandate.id, merchantId: mandate.merchants[0].id };
    }
  }
  throw new Error('no active mandate with an allowed merchant in this workspace');
}

export default function (data) {
  const payload = JSON.stringify({
    agentId: data.agentId,
    mandateId: data.mandateId,
    merchantId: data.merchantId,
    amountPaise: 41000 + Math.floor(Math.random() * 9000),
    currency: 'INR',
    purpose: 'Load test: policy decision under load',
  });
  const res = http.post(`${BASE}/api/v1/playground/spend`, payload, {
    headers: { ...headers, cookie: data.cookie },
    tags: { name: 'playground-spend' },
  });
  check(res, {
    'decision returned': (r) => r.status === 201 && !!r.json('outcome'),
  });
}
