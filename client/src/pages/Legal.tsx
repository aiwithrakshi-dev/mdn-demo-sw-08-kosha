/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { Link } from 'react-router-dom';
import { PublicLayout } from '@/components/PublicLayout';
import { Credit, WhatsAppButton } from '@/components/ui/domain';
import { CREDIT } from '@kosha/shared';

export default function Legal({ kind }: { kind: 'privacy' | 'terms' }) {
  return (
    <PublicLayout>
      <div className="mx-auto max-w-[760px] px-4 py-10 sm:px-6 lg:px-8">
        <p className="text-label uppercase tracking-wide text-primary">Legal</p>
        <h1 className="mt-1 text-display text-ink">{kind === 'privacy' ? 'Privacy notice' : 'Terms of use'}</h1>
        <p className="mt-2 text-body-sm text-ink-2">Last updated 4 December 2026 · Kosha demo, operated by mydesignnexus.</p>

        <article className="prose-kosha mt-6 flex flex-col gap-4 text-body text-ink-2" style={{ maxWidth: '68ch' }}>
          {kind === 'privacy' ? <Privacy /> : <Terms />}
        </article>

        <div className="mt-10 rounded-xl border border-line bg-surface p-5 md:p-6">
          <p className="text-body-sm text-ink">Questions about this notice? Message mydesignnexus on WhatsApp at <a href={CREDIT.contact.tel} className="font-semibold text-primary underline underline-offset-2">{CREDIT.contact.whatsapp}</a> or visit <a href={CREDIT.url} target="_blank" rel="noopener noreferrer" className="text-primary underline underline-offset-2">{CREDIT.url}</a>.</p>
          <div className="mt-3"><WhatsAppButton variant="inline" /></div>
        </div>
        <div className="mt-6 border-t border-line pt-4"><Credit /></div>
      </div>
    </PublicLayout>
  );
}

function Privacy() {
  return (
    <>
      <p>Kosha is a demonstration product. All money, merchants and cards are simulated. We still treat the data you enter with care.</p>
      <h2 className="text-h3 text-ink">What we collect</h2>
      <p>Account details (name, email, organisation), agent definitions you create, mandate rules, spend requests, decisions, receipts, ledger entries, approval actions and audit events. We also log request metadata such as timestamps and IP addresses for security.</p>
      <h2 className="text-h3 text-ink">How we use it</h2>
      <p>To run the product: authenticate you, evaluate mandates, record decisions, produce receipts and show you your workspace. We do not sell data, and we do not use it to train models.</p>
      <h2 className="text-h3 text-ink">Secrets and keys</h2>
      <p>Passwords are stored as bcrypt hashes. Agent tokens are stored as SHA-256 hashes and shown once. Signing keys and webhook secrets are encrypted at rest with AES-256-GCM and are never displayed after creation.</p>
      <h2 className="text-h3 text-ink">Cookies</h2>
      <p>One essential cookie keeps you signed in. It is HttpOnly and SameSite=None; Secure, so it works in embedded previews. There are no advertising cookies.</p>
      <h2 className="text-h3 text-ink">Retention and deletion</h2>
      <p>Demo data can be reset at any time from Settings → Data. Resetting replaces the demo organisation with fresh seed data. Audit events are retained for the life of the demo organisation.</p>
      <h2 className="text-h3 text-ink">Your choices</h2>
      <p>You can export your organisation data as JSON from Settings → Data. To delete your account, contact mydesignnexus through the WhatsApp link below.</p>
      <h2 className="text-h3 text-ink">Processors</h2>
      <p>The demo runs on Manus infrastructure with a managed MySQL database. Fonts are served from Google Fonts. No payment processor is involved because no real money moves.</p>
    </>
  );
}

function Terms() {
  return (
    <>
      <p>These terms cover the Kosha demonstration. By using the demo you accept them.</p>
      <h2 className="text-h3 text-ink">The demo is not a payment service</h2>
      <p>Kosha moves simulated money only. No card is issued, no bank is contacted, and no merchant is paid. Balances, authorizations and settlements exist inside this application.</p>
      <h2 className="text-h3 text-ink">Acceptable use</h2>
      <p>Do not use the demo to store real card numbers, bank credentials or personal data you are not allowed to share. Do not attempt to disrupt the service or access other organisations’ data.</p>
      <h2 className="text-h3 text-ink">Your responsibilities</h2>
      <p>Keep your password private. Agent tokens grant the ability to request spend; revoke any token you no longer need. Mandates are your policy, and approvals are your decisions; the demo records both faithfully.</p>
      <h2 className="text-h3 text-ink">Availability</h2>
      <p>The demo is provided as is, without warranty of uninterrupted availability. We may reset the demo organisation, change the seed data or take the service offline for maintenance.</p>
      <h2 className="text-h3 text-ink">Intellectual property</h2>
      <p>Kosha is designed and developed by mydesignnexus. Open-source components keep their own licences, listed in the repository’s NOTICE file. The Kosha name, interface and film belong to mydesignnexus.</p>
      <h2 className="text-h3 text-ink">Liability</h2>
      <p>Because no real money can move, liability is limited to the maximum permitted by law. Nothing here limits rights you have under applicable consumer law.</p>
      <h2 className="text-h3 text-ink">Contact</h2>
      <p>Write to mydesignnexus through <Link to="/#contact" className="text-primary underline">the contact section</Link> or on WhatsApp at {CREDIT.contact.whatsapp}.</p>
    </>
  );
}
