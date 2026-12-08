/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Menu, MessageCircle } from 'lucide-react';
import { CREDIT } from '@kosha/shared';
import { useAuth } from '@/lib/auth';
import { Credit, Seal, WhatsAppButton } from '@/components/ui/domain';
import { Sheet } from '@/components/ui/overlays';

export function PublicNav() {
  const { me } = useAuth();
  const [open, setOpen] = useState(false);
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
      <div className="page-wrap flex h-16 items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5" aria-label="Kosha home">
          <Seal word="K" size={34} tone="primary" ring="KOSHA · SPEND CONTROL · KOSHA · SPEND CONTROL ·" />
          <span className="text-h2 font-extrabold tracking-tight text-ink">Kosha</span>
        </Link>
        <nav className="hidden items-center gap-6 text-body-sm text-ink-2 md:flex" aria-label="Public navigation">
          <a href="/#problem" className="hover:text-ink">Why Kosha</a>
          <a href="/#how" className="hover:text-ink">How it works</a>
          <Link to="/docs" className="hover:text-ink">Docs</Link>
          <Link to="/guides" className="hover:text-ink">Guides</Link>
          <a href="/#faq" className="hover:text-ink">FAQ</a>
        </nav>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="order-last flex h-10 w-10 items-center justify-center rounded-lg text-ink-2 hover:bg-surface-2 hover:text-ink md:hidden"
            aria-label="Open navigation menu"
            aria-expanded={open}
          >
            <Menu className="h-5 w-5" aria-hidden />
          </button>
          {me ? (
            <Link to="/app" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-body-sm font-semibold text-on-primary">
              Open workspace <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          ) : (
            <>
              <Link to="/login" className="hidden h-9 items-center rounded-lg px-3 text-body-sm font-semibold text-ink hover:bg-surface-2 sm:inline-flex">Sign in</Link>
              <Link to="/signup" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-4 text-body-sm font-semibold text-on-primary hover:opacity-90">
                Start free <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </>
          )}
        </div>
      </div>
      <Sheet open={open} onOpenChange={setOpen} title="Menu" side="right">
        <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
          {[
            ['Why Kosha', '/#problem'],
            ['How it works', '/#how'],
            ['The product film', '/#film'],
            ['API and MCP docs', '/docs'],
            ['Feature clips', '/guides'],
            ['FAQ', '/#faq'],
            ['Contact', '/#contact'],
          ].map(([label, href]) => (
            <a key={label} href={href} onClick={() => setOpen(false)} className="flex h-11 items-center rounded-lg px-3 text-body text-ink hover:bg-surface-2">{label}</a>
          ))}
          <div className="mt-3 flex flex-col gap-2 border-t border-line pt-4">
            {me ? (
              <Link to="/app" onClick={() => setOpen(false)} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-body-sm font-semibold text-on-primary">Open workspace</Link>
            ) : (
              <>
                <Link to="/login" onClick={() => setOpen(false)} className="inline-flex h-10 items-center justify-center rounded-lg border border-line text-body-sm font-semibold text-ink hover:bg-surface-2">Sign in</Link>
                <Link to="/signup" onClick={() => setOpen(false)} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-primary px-4 text-body-sm font-semibold text-on-primary">Start free <ArrowRight className="h-4 w-4" aria-hidden /></Link>
              </>
            )}
          </div>
          <p className="mt-4 text-body-sm text-ink-2">WhatsApp <a className="underline underline-offset-2" href={CREDIT.contact.tel}>{CREDIT.contact.whatsapp}</a></p>
        </nav>
      </Sheet>
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-line bg-surface">
      <div className="page-wrap grid gap-10 py-12 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2.5">
            <Seal word="K" size={30} tone="primary" ring="KOSHA · SPEND CONTROL · KOSHA · SPEND CONTROL ·" />
            <span className="text-h3 font-extrabold text-ink">Kosha</span>
          </div>
          <p className="max-w-[36ch] text-body-sm text-ink-2">Signed mandates, real-time decisions, human approvals and receipts for every spend your AI agents make.</p>
          <a href={CREDIT.contact.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-body-sm font-semibold text-primary" aria-label="Chat with mydesignnexus on WhatsApp">
            <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp {CREDIT.contact.whatsapp}
          </a>
        </div>
        <FooterCol title="Product" links={[['Why Kosha', '/#problem'], ['How it works', '/#how'], ['The product film', '/#film'], ['Live demo', '/login']]} />
        <FooterCol title="Developers" links={[['API and MCP docs', '/docs'], ['Feature clips', '/guides'], ['Demo agent', '/docs#demo-agent'], ['Playground', '/app/playground']]} />
        <FooterCol title="Company" links={[['Privacy', '/privacy'], ['Terms', '/terms'], ['mydesignnexus', CREDIT.url, true], ['Contact', '/#contact']]} />
      </div>
      <div className="border-t border-line">
        <div className="page-wrap flex flex-wrap items-center justify-between gap-2 py-4">
          <Credit />
          <p className="text-body-sm text-ink-2">WhatsApp Contact: <a href={CREDIT.contact.tel} className="underline underline-offset-2 hover:text-ink">{CREDIT.contact.whatsapp}</a></p>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, links }: { title: string; links: Array<[string, string, boolean?]> }) {
  return (
    <div>
      <p className="mb-3 text-label uppercase tracking-wide text-ink-2">{title}</p>
      <ul className="flex flex-col gap-2">
        {links.map(([label, href, external]) => (
          <li key={label}>
            {external ? (
              <a href={href} target="_blank" rel="noopener noreferrer" className="text-body-sm text-ink hover:text-primary">{label}</a>
            ) : href.startsWith('/#') ? (
              <a href={href} className="text-body-sm text-ink hover:text-primary">{label}</a>
            ) : (
              <Link to={href} className="text-body-sm text-ink hover:text-primary">{label}</Link>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-paper">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-md focus:bg-surface focus:px-4 focus:py-2">Skip to content</a>
      <PublicNav />
      <main id="main">{children}</main>
      <PublicFooter />
      <WhatsAppButton />
    </div>
  );
}
