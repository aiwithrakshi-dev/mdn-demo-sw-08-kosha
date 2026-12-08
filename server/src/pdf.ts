/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { chromium } from 'playwright-core';
import { formatPaise, CREDIT } from '@kosha/shared';

interface ReceiptPdfData {
  decision: { id: number; outcome: string; sentence: string | null; receiptHash: string | null; latencyMs: number; decidedAt: Date; rulesEvaluated: unknown[] };
  request: { amountPaise: number; currency: string; purpose: string; merchantId?: number };
  merchant: { name: string };
  agent: { name: string };
  version: { version: number; signedAt: Date | null } | null;
  approverName: string | null;
}

export function receiptHtml(data: ReceiptPdfData): string {
  const rules = (data.decision.rulesEvaluated as Array<{ label: string; input: string; limit: string; result: string; message: string }>) ?? [];
  const word = data.decision.outcome === 'approved' ? 'Approved' : data.decision.outcome === 'declined' ? 'Declined' : 'Needs approval';
  const colour = data.decision.outcome === 'approved' ? '#1E7A4C' : data.decision.outcome === 'declined' ? '#B42318' : '#8A5D00';
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    body { font-family: 'Hanken Grotesk', system-ui, sans-serif; color: #16181B; background: #FAF8F5; padding: 48px; font-size: 13px; line-height: 1.55; }
    h1 { font-size: 24px; margin: 0 0 4px; }
    .meta { color: #62656B; font-size: 12px; }
    .seal { width: 92px; height: 92px; border: 3px double ${colour}; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: ${colour}; font-weight: 700; text-transform: uppercase; letter-spacing: 2px; font-size: 11px; margin: 24px 0; }
    .sentence { font-size: 16px; font-weight: 600; margin: 16px 0; }
    .amount { font-family: 'Martian Mono', monospace; font-size: 32px; font-weight: 700; margin: 8px 0; }
    table { width: 100%; border-collapse: collapse; margin-top: 24px; }
    th, td { text-align: left; padding: 8px; border-bottom: 1px solid #E2DDD5; vertical-align: top; }
    th { font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #62656B; }
    .fail { color: #B42318; font-weight: 600; } .pass { color: #1E7A4C; } .review { color: #8A5D00; font-weight: 600; }
    .hash { font-family: 'Martian Mono', monospace; font-size: 10px; word-break: break-all; color: #62656B; }
    footer { margin-top: 40px; padding-top: 12px; border-top: 1px solid #E2DDD5; font-size: 10px; color: #62656B; }
  </style></head><body>
    <div style="display:flex;justify-content:space-between;align-items:flex-start">
      <div><h1>Kosha decision receipt</h1><div class="meta">Decision #${data.decision.id} · ${new Date(data.decision.decidedAt).toLocaleString('en-IN')} IST</div></div>
      <div style="text-align:right" class="meta">Simulated money: nothing is charged</div>
    </div>
    <div class="seal">${word}</div>
    <div class="amount">${formatPaise(data.request.amountPaise)}</div>
    <div class="meta">${data.merchant.name} · ${data.agent.name} · mandate v${data.version?.version ?? 1}</div>
    <div class="sentence">${data.decision.sentence}</div>
    <div class="meta">${data.approverName ? `Approved by ${data.approverName}` : 'Decided by the policy engine'} · ${data.decision.latencyMs} ms</div>
    <table><thead><tr><th>Rule</th><th>Input</th><th>Limit</th><th>Result</th></tr></thead><tbody>
    ${rules.map((r) => `<tr><td><strong>${r.label}</strong><br/><span class="meta">${r.message}</span></td><td>${r.input}</td><td>${r.limit}</td><td class="${r.result}">${r.result}</td></tr>`).join('')}
    </tbody></table>
    <p class="hash">Decision hash (SHA-256): ${data.decision.receiptHash}</p>
    <footer>Kosha · Design & developed by mydesignnexus — ${CREDIT.url} · ${CREDIT.contact.label}: ${CREDIT.contact.whatsapp}. This receipt is outside the hashed decision content and carries only the small credit line.</footer>
  </body></html>`;
}

export async function renderPdf(html: string): Promise<Buffer> {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'load' });
    const pdf = await page.pdf({ format: 'A4', printBackground: true, margin: { top: '16mm', bottom: '16mm', left: '14mm', right: '14mm' } });
    return Buffer.from(pdf);
  } finally {
    await browser.close();
  }
}
