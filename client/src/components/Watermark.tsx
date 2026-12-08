/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { CREDIT } from '@kosha/shared';

/**
 * The quiet watermark: fixed to the bottom-right of the workspace, out of the
 * way of content, never intercepting clicks (Section 14).
 */
export function Watermark({ compact = false }: { compact?: boolean }) {
  if (compact) return null;
  return (
    <a
      href={CREDIT.url}
      target="_blank"
      rel="noopener noreferrer"
      className="pointer-events-none fixed right-0 top-1/2 z-20 select-none text-[10px] font-medium uppercase tracking-[0.18em] text-ink-2/50 transition-opacity hover:opacity-100"
      style={{ writingMode: 'vertical-rl', transform: 'translateY(-50%)' }}
      aria-label="mydesignnexus — mydesignnexus.in"
    >
      {CREDIT.watermark} · {CREDIT.watermarkSub}
    </a>
  );
}
