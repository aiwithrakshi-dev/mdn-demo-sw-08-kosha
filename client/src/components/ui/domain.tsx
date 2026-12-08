/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { CheckCircle2, XCircle, Clock3, AlertTriangle, RotateCw, ShieldCheck, MessageCircle, Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import type { ReactNode } from 'react';
import { CREDIT, SIMULATED_BANNER, formatPaise, formatPercent } from '@kosha/shared';
import { cn } from '@/lib/cn';
import { Button } from './core';

type Tone = 'approved' | 'declined' | 'waiting' | 'info' | 'neutral';

const toneClass: Record<Tone, string> = {
  approved: 'border-approved/35 bg-approved/10 text-approved',
  declined: 'border-declined/35 bg-declined/10 text-declined',
  waiting: 'border-waiting/35 bg-waiting/10 text-waiting',
  info: 'border-info/35 bg-info/10 text-info',
  neutral: 'border-line bg-surface-2 text-ink-2',
};

const toneIcon: Record<Tone, ReactNode> = {
  approved: <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />,
  declined: <XCircle className="h-3.5 w-3.5" aria-hidden />,
  waiting: <Clock3 className="h-3.5 w-3.5" aria-hidden />,
  info: <ShieldCheck className="h-3.5 w-3.5" aria-hidden />,
  neutral: null,
};

export function StatusPill({ tone, children, className }: { tone: Tone; children: ReactNode; className?: string }) {
  return (
    <span className={cn('inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-label font-semibold', toneClass[tone], className)}>
      {toneIcon[tone]}
      {children}
    </span>
  );
}

export function decisionTone(outcome: string): Tone {
  return outcome === 'approved' ? 'approved' : outcome === 'declined' ? 'declined' : 'waiting';
}

export function decisionWord(outcome: string): string {
  return outcome === 'approved' ? 'Approved' : outcome === 'declined' ? 'Declined' : 'Needs approval';
}

export function Seal({ word, tone = 'approved', size = 92, ring, className }: { word: string; tone?: 'approved' | 'declined' | 'waiting' | 'primary'; size?: number; ring?: string; className?: string }) {
  const colour = tone === 'approved' ? 'text-approved' : tone === 'declined' ? 'text-declined' : tone === 'waiting' ? 'text-waiting' : 'text-primary';
  return (
    <span className={cn('relative inline-flex shrink-0 items-center justify-center rounded-full', colour, className)} style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
        <circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" strokeWidth="1.2" opacity="0.55" />
        <circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="1 2.6" opacity="0.8" />
        <path id={`seal-${word.replace(/\W/g, '')}`} d="M 50,50 m -33,0 a 33,33 0 1,1 66,0 a 33,33 0 1,1 -66,0" fill="none" />
        <text fontSize="7.6" fontWeight="700" letterSpacing="1.4" fill="currentColor" fontFamily="Hanken Grotesk">
          <textPath href={`#seal-${word.replace(/\W/g, '')}`} startOffset="6%">{ring ?? 'KOSHA · SPEND CONTROL · KOSHA · SPEND CONTROL ·'}</textPath>
        </text>
      </svg>
      <span className="relative text-center text-[11px] font-bold uppercase leading-tight tracking-[0.14em]" style={{ maxWidth: size * 0.62 }}>{word}</span>
    </span>
  );
}

export function KPI({ label, value, sub, tone, icon, loading }: { label: string; value: ReactNode; sub?: ReactNode; tone?: Tone; icon?: ReactNode; loading?: boolean }) {
  return (
    <div className="card flex h-full min-h-[128px] flex-col p-4 sm:min-h-[136px] sm:p-5" aria-busy={loading || undefined}>
      <div className="flex items-start justify-between gap-3">
        <p className="eyebrow pt-0.5 text-[11px] sm:text-label">{label}</p>
        {icon ? <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2 text-ink-2" aria-hidden>{icon}</span> : null}
      </div>
      {loading ? (
        <div className="mt-4 flex flex-col gap-2">
          <Skeleton className="h-8 w-28" />
          <Skeleton className="h-4 w-20" />
        </div>
      ) : (
        <div className="mt-auto pt-4">
          <p className={cn('font-mono text-[26px] tnum sm:text-figure-lg', tone === 'declined' ? 'text-declined' : tone === 'approved' ? 'text-approved' : tone === 'waiting' ? 'text-waiting' : 'text-ink')}>{value}</p>
          {sub ? <p className="mt-1.5 text-body-sm text-ink-2">{sub}</p> : null}
        </div>
      )}
    </div>
  );
}

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: string; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return (
    <header className="mb-6 flex flex-col gap-4 md:mb-8 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-2 flex items-center gap-2 text-label uppercase tracking-[0.08em] text-ink-2">
            <span className="h-1 w-1 rounded-full bg-primary" aria-hidden />
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-[30px] font-bold leading-[1.15] tracking-[-0.02em] text-ink">{title}</h1>
        {subtitle ? <p className="mt-2 max-w-[72ch] text-body leading-6 text-ink-2">{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap items-center gap-2 md:pb-0.5">{actions}</div> : null}
    </header>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('animate-pulse rounded-md bg-surface-2', className)} aria-hidden />;
}

export function TableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="flex flex-col gap-2 p-5" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} className="h-11 w-full" />
      ))}
    </div>
  );
}

export function EmptyState({ title, body, action, icon }: { title: string; body: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <span className="flex h-12 w-12 items-center justify-center rounded-full border border-line bg-surface-2 text-ink-2">{icon ?? <ShieldCheck className="h-5 w-5" />}</span>
      <h3 className="text-h3 text-ink">{title}</h3>
      <p className="max-w-[46ch] text-body-sm leading-5 text-ink-2">{body}</p>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  return (
    <div className="card flex flex-col items-center justify-center gap-3 px-6 py-14 text-center" role="alert">
      <AlertTriangle className="h-6 w-6 text-declined" />
      <p className="text-body-sm text-ink">{message ?? 'We could not load this. Check your connection and try again.'}</p>
      {onRetry ? (
        <Button size="sm" onClick={onRetry}>
          <RotateCw className="h-4 w-4" /> Try again
        </Button>
      ) : null}
    </div>
  );
}

export function CapMeter({ label, used, cap, compact }: { label: string; used: number; cap: number; compact?: boolean }) {
  const pct = cap > 0 ? Math.min(100, (used / cap) * 100) : 0;
  const tone = pct >= 95 ? 'bg-declined' : pct >= 75 ? 'bg-waiting' : 'bg-approved';
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3 text-body-sm">
        <span className="text-ink-2">{label}</span>
        <span className="font-mono text-ink tnum">
          {formatPaise(used)} <span className="text-ink-2">/ {formatPaise(cap)}</span>
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2" role="meter" aria-valuemin={0} aria-valuemax={cap} aria-valuenow={used} aria-label={label}>
        <div className={cn('h-full rounded-full transition-[width] duration-500', tone)} style={{ width: `${pct}%` }} />
      </div>
      {!compact ? <p className="text-label text-ink-2">{formatPercent(used, cap)} used</p> : null}
    </div>
  );
}

export function SimulatedBanner({ className }: { className?: string }) {
  return (
    <div className={cn('flex items-center gap-2.5 rounded-lg border border-info/30 bg-info/[0.07] px-4 py-2.5 text-body-sm text-info', className)} role="note">
      <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />
      <span>{SIMULATED_BANNER}</span>
    </div>
  );
}

export function Credit({ className, compact }: { className?: string; compact?: boolean }) {
  return (
    <p className={cn('text-body-sm text-ink-2', className)}>
      {compact ? (
        <a href={CREDIT.url} target="_blank" rel="noopener noreferrer" className="underline decoration-line underline-offset-2 hover:text-ink">
          {CREDIT.name}
        </a>
      ) : (
        <>
          Design &amp; developed by{' '}
          <a href={CREDIT.url} target="_blank" rel="noopener noreferrer" className="underline decoration-line underline-offset-2 hover:text-ink">
            {CREDIT.name} — https://www.mydesignnexus.in/
          </a>
        </>
      )}
    </p>
  );
}

export function WhatsAppButton({ variant = 'floating', label }: { variant?: 'floating' | 'inline'; label?: string }) {
  if (variant === 'inline') {
    return (
      <a
        href={CREDIT.contact.link}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-body-sm font-semibold text-on-primary hover:opacity-90"
        aria-label="Chat with mydesignnexus on WhatsApp"
      >
        <MessageCircle className="h-4 w-4" aria-hidden /> {label ?? 'Chat on WhatsApp'}
      </a>
    );
  }
  return (
    <a
      href={CREDIT.contact.link}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-6 right-5 z-40 flex h-11 w-11 items-center justify-center rounded-full bg-primary text-on-primary shadow-2 transition-transform hover:scale-105 md:h-[52px] md:w-[52px] max-md:bottom-[84px]"
      aria-label="Chat with mydesignnexus on WhatsApp"
    >
      <MessageCircle className="h-5 w-5 md:h-6 md:w-6" aria-hidden />
    </a>
  );
}

export function BrowserFrame({ url, children, className, size = 'md' }: { url: string; children: ReactNode; className?: string; size?: 'md' | 'lg' }) {
  return (
    <div className={cn('overflow-hidden rounded-xl border border-line bg-surface shadow-2', className)}>
      <div className={cn('flex items-center gap-2 border-b border-line bg-surface-2 px-3', size === 'lg' ? 'h-10' : 'h-8')}>
        <span className="flex gap-1.5" aria-hidden>
          <span className="h-2 w-2 rounded-full bg-declined/60" />
          <span className="h-2 w-2 rounded-full bg-waiting/60" />
          <span className="h-2 w-2 rounded-full bg-approved/60" />
        </span>
        <span className="mx-auto rounded-sm border border-line bg-surface px-3 py-0.5 font-mono text-[10px] text-ink-2">{url}</span>
      </div>
      {children}
    </div>
  );
}

export function PlaySeal({ size = 96, label = 'Play the product film' }: { size?: number; label?: string }) {
  return (
    <span className="seal bg-surface/90 backdrop-blur-sm" style={{ width: size, height: size }} role="img" aria-label={label}>
      <Play className="ml-1 h-8 w-8 fill-current" aria-hidden />
    </span>
  );
}

export function SectionLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="inline-flex items-center gap-1 text-body-sm font-semibold text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary">
      {children}
    </Link>
  );
}
