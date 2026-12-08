/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { CheckCircle2, Clock3, XCircle } from 'lucide-react';
import { formatPaise } from '@kosha/shared';
import { CREDIT } from '@kosha/shared';
import { Seal, StatusPill } from '@/components/ui/domain';

export interface ReceiptData {
  decision: {
    id: number;
    outcome: string;
    sentence: string;
    receiptHash: string;
    latencyMs: number;
    decidedAt: string;
    rulesEvaluated: Array<{ rule: string; label: string; input: string; limit: string; result: string; message: string }>;
  };
  request: { amountPaise: number; currency: string; purpose: string };
  merchant: { name: string; categoryCode?: string; country?: string };
  agent: { name: string; operator?: string };
  version: { version: number; signedAt?: string | null } | null;
  approverName: string | null;
  instrument?: { kind: string; maskedNumber: string | null } | null;
}

export function ReceiptView({ data, compact }: { data: ReceiptData; compact?: boolean }) {
  const outcome = data.decision.outcome;
  const word = outcome === 'approved' ? 'Approved' : outcome === 'declined' ? 'Declined' : 'Needs approval';
  return (
    <div className={compact ? '' : 'mx-auto max-w-[760px]'}>
      <div className="rounded-xl border border-line bg-surface p-6 shadow-1 md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-label uppercase tracking-[0.06em] text-ink-2">Decision receipt</p>
            <p className="mt-1 font-mono text-[11px] text-ink-2">Decision #{data.decision.id} · {new Date(data.decision.decidedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}</p>
          </div>
          <StatusPill tone={outcome === 'approved' ? 'approved' : outcome === 'declined' ? 'declined' : 'waiting'}>{word}</StatusPill>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-6">
          <Seal word={word} size={104} tone={outcome === 'approved' ? 'approved' : outcome === 'declined' ? 'declined' : 'waiting'} ring={`KOSHA · ${word.toUpperCase()} · KOSHA · ${word.toUpperCase()} ·`} />
          <div className="min-w-0">
            <p className="font-mono text-figure-xl text-ink">{formatPaise(data.request.amountPaise)}</p>
            <p className="mt-1 text-body text-ink-2">{data.merchant.name} · {data.agent.name}</p>
            <p className="text-body-sm text-ink-2">{data.request.purpose}</p>
          </div>
        </div>

        <p className="mt-6 max-w-measure text-body text-ink" style={{ maxWidth: '64ch' }}>{data.decision.sentence}</p>

        <div className="mt-5 grid gap-3 border-y border-line py-4 sm:grid-cols-4">
          <Meta label="Mandate" value={`v${data.version?.version ?? 1}`} />
          <Meta label="Decided by" value={data.approverName ?? 'Policy engine'} />
          <Meta label="Latency" value={`${data.decision.latencyMs} ms`} />
          <Meta label="Instrument" value={data.instrument ? (data.instrument.maskedNumber ?? 'Simulated wallet') : 'None (no money moved)'} />
        </div>

        <h3 className="mt-6 text-h3 text-ink">Rules checked</h3>
        <div className="mt-2 overflow-x-auto rounded-md border border-line">
          <table className="w-full min-w-[560px] text-left text-body-sm">
            <thead className="bg-surface-2 text-label uppercase tracking-[0.06em] text-ink-2">
              <tr>
                <th className="px-4 py-2.5">Rule</th>
                <th className="px-4 py-2.5">Input</th>
                <th className="px-4 py-2.5">Limit</th>
                <th className="px-4 py-2.5">Result</th>
              </tr>
            </thead>
            <tbody>
              {data.decision.rulesEvaluated.map((r, i) => (
                <tr key={`${r.rule}-${i}`} className="border-t border-line align-top">
                  <td className="px-4 py-2.5">
                    <span className="font-semibold text-ink">{r.label}</span>
                    <span className="mt-0.5 block text-[12px] text-ink-2">{r.message}</span>
                  </td>
                  <td className="px-4 py-2.5 font-mono text-[12px] text-ink">{r.input}</td>
                  <td className="px-4 py-2.5 font-mono text-[12px] text-ink">{r.limit}</td>
                  <td className="px-4 py-2.5">
                    <span className={`inline-flex items-center gap-1 font-mono text-[11px] uppercase ${r.result === 'pass' ? 'text-approved' : r.result === 'fail' ? 'text-declined' : r.result === 'review' ? 'text-waiting' : 'text-ink-2'}`}>
                      {r.result === 'pass' ? <CheckCircle2 className="h-3 w-3" /> : r.result === 'fail' ? <XCircle className="h-3 w-3" /> : <Clock3 className="h-3 w-3" />}
                      {r.result}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-4 rounded-md bg-surface-2 p-3">
          <p className="text-label uppercase tracking-[0.06em] text-ink-2">Decision hash (SHA-256)</p>
          <p className="mt-1 break-all font-mono text-[11px] text-ink">{data.decision.receiptHash}</p>
        </div>
      </div>
      <p className="mt-3 px-1 text-[12px] text-ink-2">
        Kosha · Design &amp; developed by <a className="underline underline-offset-2" href={CREDIT.url} target="_blank" rel="noopener noreferrer">mydesignnexus</a> · outside the hashed decision content
      </p>
    </div>
  );
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <p className="text-label uppercase tracking-[0.06em] text-ink-2">{label}</p>
      <p className="truncate font-mono text-body-sm text-ink">{value}</p>
    </div>
  );
}
