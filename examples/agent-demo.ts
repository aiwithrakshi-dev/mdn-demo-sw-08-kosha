/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 *
 * A minimal agent that talks to Kosha over MCP: it lists its mandates, dry-runs a
 * spend, asks for authorisation with a signed request, then fetches the receipt.
 *
 * Run (server must be up):  pnpm --filter @kosha/examples demo
 */

import { readFileSync } from 'node:fs';
import { createPrivateKey, randomUUID, sign } from 'node:crypto';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const BASE = process.env.KOSHA_URL ?? 'http://localhost:3000';
const TOKEN = process.env.KOSHA_AGENT_TOKEN ?? 'ksa_live_traveldesk_7Qx4mR2vB9nK1sT6';
let agentId = Number(process.env.KOSHA_AGENT_ID ?? 0);

const keyFile = JSON.parse(readFileSync(new URL('./demo-agent-key.json', import.meta.url), 'utf8')) as { private: Record<string, string> };
const privateKey = createPrivateKey({ key: keyFile.private as import('crypto').JsonWebKey, format: 'jwk' });

/** Same canonicalisation the server uses: sorted keys, no whitespace. */
function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  const obj = value as Record<string, unknown>;
  return `{${Object.keys(obj)
    .sort()
    .map((k) => `${JSON.stringify(k)}:${canonicalJson(obj[k])}`)
    .join(',')}}`;
}

function parse(result: unknown): unknown {
  const content = (result as { content?: Array<{ type?: string; text?: string }> }).content ?? [];
  const text = content.find((c) => c.type === 'text')?.text ?? '{}';
  return JSON.parse(text);
}

async function main() {
  const client = new Client({ name: 'brightline-traveldesk', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${TOKEN}` } },
  });
  await client.connect(transport);
  console.log(`Connected to ${BASE}/mcp as ${TOKEN.slice(0, 18)}…`);

  const tools = await client.listTools();
  console.log('Tools:', tools.tools.map((t) => t.name).join(', '));

  const mandates = parse(await client.callTool({ name: 'list_my_mandates', arguments: {} })) as {
    agent: { id: number; name: string; status: string };
    mandates: Array<{ mandateId: number; title: string; status: string; version: number; rules: { merchantIds: number[]; perTxnCapPaise: number } }>;
  };
  agentId = agentId || mandates.agent.id;
  const mandate = mandates.mandates.find((m) => m.status === 'active') ?? mandates.mandates[0];
  console.log(`Agent: ${mandates.agent.name} (${mandates.agent.status}) · mandate ${mandate.mandateId} v${mandate.version}`);

  const merchantId = mandate.rules.merchantIds[0];
  const check = parse(
    await client.callTool({
      name: 'check_spend',
      arguments: { mandateId: mandate.mandateId, merchantId, amountPaise: 1250000, currency: 'INR', purpose: 'Dry run: client dinner' },
    }),
  );
  console.log('Dry run:', check);

  // The server verifies the canonical JSON of the request body with agentId,
  // excluding signature, nonce, timestamp and idempotencyKey.
  const body = {
    agentId,
    mandateId: mandate.mandateId,
    merchantId,
    amountPaise: 1250000,
    currency: 'INR',
    purpose: 'Client dinner in Bengaluru',
  };
  const signature = sign('sha256', Buffer.from(canonicalJson(body)), { key: privateKey, dsaEncoding: 'ieee-p1363' }).toString('base64url');
  const spend = parse(
    await client.callTool({
      name: 'request_spend',
      arguments: { ...body, nonce: randomUUID(), timestamp: new Date().toISOString(), signature, idempotencyKey: randomUUID() },
    }),
  ) as { decisionId?: number; outcome?: string; sentence?: string; receiptUrl?: string; error?: string };
  console.log('Decision:', spend);

  if (spend.decisionId) {
    const receipt = parse(await client.callTool({ name: 'get_receipt', arguments: { decisionId: spend.decisionId } }));
    console.log('Receipt:', receipt);
    console.log(`Open it at ${BASE}${spend.receiptUrl}`);
  }

  await client.close();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
