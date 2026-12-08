/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { Download, MessageCircle } from 'lucide-react';
import { api } from '@/lib/api';
import { CREDIT } from '@kosha/shared';
import { Button } from '@/components/ui/core';
import { EmptyState, ErrorState, Seal, Skeleton } from '@/components/ui/domain';
import { ReceiptView, type ReceiptData } from '@/components/ReceiptView';

export default function ReceiptPage() {
  const { token } = useParams();
  const q = useQuery({ queryKey: ['receipt', token], queryFn: () => api<ReceiptData & { organization: { name: string } }>(`/receipts/${token}`), retry: false });

  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-line">
        <div className="page-wrap flex h-16 items-center justify-between">
          <a href="/" className="flex items-center gap-2.5" aria-label="Kosha home">
            <Seal word="K" size={32} tone="primary" ring="KOSHA · SPEND CONTROL · KOSHA · SPEND CONTROL ·" />
            <span className="text-h2 font-extrabold text-ink">Kosha</span>
          </a>
          <div className="flex items-center gap-2">
            {token ? (
              <a href={`/api/v1/receipts/${token}/pdf`} download>
                <Button size="sm"><Download className="h-4 w-4" aria-hidden /> Download PDF</Button>
              </a>
            ) : null}
            <a href={CREDIT.contact.link} target="_blank" rel="noopener noreferrer">
              <Button size="sm" variant="primary"><MessageCircle className="h-4 w-4" aria-hidden /> Ask a question</Button>
            </a>
          </div>
        </div>
      </header>
      <main className="page-wrap py-10">
        {q.isLoading ? (
          <div className="mx-auto max-w-[760px]"><Skeleton className="h-[640px] w-full" /></div>
        ) : q.isError ? (
          <div className="mx-auto max-w-[560px] rounded-lg border border-line bg-surface">
            <EmptyState title="This receipt link is not valid" body="The link may have expired or been mistyped. Ask the sender for a fresh receipt link." action={<a href="/" className="text-body-sm font-semibold text-primary">Go to Kosha</a>} />
          </div>
        ) : q.data ? (
          <ReceiptView data={q.data} />
        ) : (
          <ErrorState onRetry={() => q.refetch()} />
        )}
      </main>
      <footer className="border-t border-line">
        <div className="page-wrap flex flex-wrap items-center justify-between gap-2 py-4">
          <p className="text-body-sm text-ink-2">Kosha · Design &amp; developed by <a href={CREDIT.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">{CREDIT.name}</a></p>
          <p className="text-body-sm text-ink-2">WhatsApp Contact: <a href={CREDIT.contact.tel} className="underline underline-offset-2">{CREDIT.contact.whatsapp}</a></p>
        </div>
      </footer>
    </div>
  );
}
