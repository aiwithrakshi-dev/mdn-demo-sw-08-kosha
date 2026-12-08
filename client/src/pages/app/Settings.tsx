/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Copy, Download, Plus, Trash2, UserPlus } from 'lucide-react';
import { api, ApiError, download } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/toast';
import { formatPaise } from '@kosha/shared';
import { Button, Field, Input, Select } from '@/components/ui/core';
import { Checkbox, Dialog, DialogContent, Switch } from '@/components/ui/overlays';
import { ErrorState, PageHeader, Skeleton, StatusPill } from '@/components/ui/domain';

const SECTIONS = [
  { id: 'organisation', label: 'Organisation' },
  { id: 'approvals', label: 'Approvals & risk' },
  { id: 'team', label: 'Team' },
  { id: 'webhooks', label: 'Webhooks' },
  { id: 'account', label: 'Account' },
  { id: 'data', label: 'Data' },
];

export default function SettingsPage() {
  const { section = 'organisation' } = useParams();
  return (
    <div>
      <PageHeader eyebrow="Workspace" title="Settings" subtitle="How your organisation approves, who can act, and where events go." />
      <div className="scroll-x mb-6 flex gap-1 overflow-x-auto border-b border-line">
        {SECTIONS.map((s) => (
          <Link key={s.id} to={`/app/settings/${s.id}`} className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-body-sm transition-colors ${section === s.id ? 'border-primary font-semibold text-ink' : 'border-transparent text-ink-2 hover:text-ink'}`}>{s.label}</Link>
        ))}
      </div>
      {section === 'organisation' ? <Organisation /> : null}
      {section === 'approvals' ? <Approvals /> : null}
      {section === 'team' ? <Team /> : null}
      {section === 'webhooks' ? <Webhooks /> : null}
      {section === 'account' ? <Account /> : null}
      {section === 'data' ? <Data /> : null}
      {!SECTIONS.some((s) => s.id === section) ? <ErrorState message="Unknown settings section." /> : null}
    </div>
  );
}

function Organisation() {
  const { refresh } = useAuth();
  const { push } = useToast();
  const q = useQuery({ queryKey: ['org'], queryFn: () => api<{ org: { name: string; timezone: string; watermarkOn: boolean } }>('/org') });
  const [form, setForm] = useState({ name: '', timezone: 'Asia/Kolkata', watermarkOn: true });
  useEffect(() => {
    if (q.data) setForm({ name: q.data.org.name, timezone: q.data.org.timezone, watermarkOn: q.data.org.watermarkOn });
  }, [q.data]);
  const save = useMutation({
    mutationFn: () => api('/org', { method: 'PUT', body: form }),
    onSuccess: async () => {
      push('Organisation updated.');
      await refresh();
      q.refetch();
    },
    onError: (err) => push(err instanceof ApiError ? err.message : 'Could not save.', 'error'),
  });
  if (q.isLoading) return <Skeleton className="h-64 w-full" />;
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  return (
    <section className="max-w-2xl rounded-xl border border-line bg-surface p-5 md:p-6">
      <h2 className="text-h3 text-ink">Organisation</h2>
      <p className="mt-1 text-body-sm text-ink-2">Name and timezone used across mandates, receipts and reports.</p>
      <div className="mt-5 flex flex-col gap-4 border-t border-line pt-5">
        <Field label="Name" htmlFor="org-name" required><Input id="org-name" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
        <Field label="Timezone" htmlFor="org-tz" hint="Allowed hours are evaluated in this timezone." required>
          <Select id="org-tz" value={form.timezone} onChange={(e) => setForm((f) => ({ ...f, timezone: e.target.value }))}>
            {['Asia/Kolkata', 'UTC', 'Asia/Singapore', 'Europe/London', 'America/New_York'].map((t) => <option key={t} value={t}>{t}</option>)}
          </Select>
        </Field>
        <div className="flex items-center justify-between gap-4 rounded-lg border border-line bg-surface-2/40 px-4 py-3">
          <div className="min-w-0"><p className="text-body-sm font-semibold text-ink">Watermark receipts</p><p className="text-[12px] leading-4 text-ink-2">Adds the “Simulated money” mark to exported receipts.</p></div>
          <Switch checked={form.watermarkOn} onCheckedChange={(v) => setForm((f) => ({ ...f, watermarkOn: v }))} label="Watermark receipts" srOnly id="watermark" />
        </div>
        <div className="flex justify-end pt-1"><Button variant="primary" loading={save.isPending} onClick={() => save.mutate()}>Save changes</Button></div>
      </div>
    </section>
  );
}

function Approvals() {
  const { push } = useToast();
  const q = useQuery({ queryKey: ['org'], queryFn: () => api<{ org: { settings: { approvalTtlMinutes?: number; riskReviewThreshold?: number; riskDeclineThreshold?: number; anomalyVelocityThreshold?: number } | null } }>('/org') });
  const [form, setForm] = useState({ approvalTtlMinutes: 30, riskReviewThreshold: 50, riskDeclineThreshold: 80, anomalyVelocityThreshold: 8 });
  useEffect(() => {
    if (q.data?.org.settings) setForm((f) => ({ ...f, ...q.data?.org.settings }));
  }, [q.data]);
  const save = useMutation({
    mutationFn: () => api('/org/settings', { method: 'PUT', body: form }),
    onSuccess: () => push('Settings saved.'),
    onError: (err) => push(err instanceof ApiError ? err.message : 'Could not save.', 'error'),
  });
  if (q.isLoading) return <Skeleton className="h-64 w-full" />;
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  const num = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: Number(e.target.value) }));
  return (
    <section className="max-w-3xl rounded-xl border border-line bg-surface p-5 md:p-6">
      <h2 className="text-h3 text-ink">Approvals & risk</h2>
      <p className="mt-1 text-body-sm text-ink-2">These defaults apply across mandates unless a mandate overrides them.</p>
      <div className="mt-5 grid gap-x-5 gap-y-4 border-t border-line pt-5 sm:grid-cols-2">
        <Field label="Approval expiry (minutes)" htmlFor="ttl" hint="Requests expire and are declined automatically."><Input id="ttl" type="number" min="5" max="1440" value={form.approvalTtlMinutes} onChange={num('approvalTtlMinutes')} /></Field>
        <Field label="Velocity alert threshold" htmlFor="vel" hint="Requests in the anomaly window before a signal."><Input id="vel" type="number" min="2" max="100" value={form.anomalyVelocityThreshold} onChange={num('anomalyVelocityThreshold')} /></Field>
        <Field label="Risk review threshold" htmlFor="rev" hint="Risk score at which a human is asked."><Input id="rev" type="number" min="10" max="95" value={form.riskReviewThreshold} onChange={num('riskReviewThreshold')} /></Field>
        <Field label="Risk decline threshold" htmlFor="dec" hint="Risk score at which the request is declined."><Input id="dec" type="number" min="20" max="100" value={form.riskDeclineThreshold} onChange={num('riskDeclineThreshold')} /></Field>
      </div>
      <div className="mt-5 flex justify-end border-t border-line pt-4"><Button variant="primary" loading={save.isPending} onClick={() => save.mutate()}>Save settings</Button></div>
    </section>
  );
}

function Team() {
  const qc = useQueryClient();
  const { push } = useToast();
  const { me } = useAuth();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ email: '', role: 'approver', approvalLimitPaise: 5000000 });
  const [error, setError] = useState<string | null>(null);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['team'], queryFn: () => api<{ items: Array<{ id: number; name: string; email: string; role: string; approvalLimitPaise: number }>; invites: Array<{ id: number; email: string; role: string; expiresAt: string }> }>('/team') });

  const invite = useMutation({
    mutationFn: () => api<{ demoLink?: string }>('/team/invite', { method: 'POST', body: form }),
    onSuccess: (res) => {
      setInviteLink(res.demoLink ?? null);
      push('Invitation created.');
      qc.invalidateQueries({ queryKey: ['team'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not invite.'),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api(`/team/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      push('Member removed.');
      qc.invalidateQueries({ queryKey: ['team'] });
    },
    onError: (err) => push(err instanceof ApiError ? err.message : 'Could not remove.', 'error'),
  });

  if (q.isLoading) return <Skeleton className="h-64 w-full" />;
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 className="text-h3 text-ink">Team</h2>
        <Button size="sm" variant="primary" onClick={() => { setOpen(true); setInviteLink(null); setError(null); }}><UserPlus className="h-4 w-4" aria-hidden /> Invite</Button>
      </div>
      <ul className="divide-y divide-line md:hidden">
        {q.data?.items.map((m) => (
          <li key={m.id} className="flex items-start justify-between gap-3 px-4 py-3.5">
            <div className="min-w-0">
              <p className="truncate text-body-sm font-semibold text-ink">{m.name}</p>
              <p className="truncate text-[12px] text-ink-2">{m.email}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2"><StatusPill tone={m.role === 'owner' ? 'approved' : 'neutral'}>{m.role.replace('_', ' ')}</StatusPill><span className="font-mono text-[12px] text-ink-2">{m.approvalLimitPaise === 0 ? 'Unlimited' : formatPaise(m.approvalLimitPaise)}</span></div>
            </div>
            {m.id !== me?.user.id ? <Button size="sm" variant="ghost" onClick={() => remove.mutate(m.id)} aria-label={`Remove ${m.name}`}><Trash2 className="h-4 w-4" /></Button> : <span className="text-[11px] text-ink-2">you</span>}
          </li>
        ))}
      </ul>
      <div className="scroll-x hidden overflow-x-auto md:block">
      <table className="data-table">
        <thead><tr><th>Member</th><th>Role</th><th>Approval limit</th><th className="text-right">Action</th></tr></thead>
        <tbody>
          {q.data?.items.map((m) => (
            <tr key={m.id}>
              <td><span className="block font-medium text-ink">{m.name}</span><span className="text-[12px] text-ink-2">{m.email}</span></td>
              <td><StatusPill tone={m.role === 'owner' ? 'approved' : 'neutral'}>{m.role.replace('_', ' ')}</StatusPill></td>
              <td className="font-mono text-ink-2">{m.approvalLimitPaise === 0 ? 'Unlimited' : formatPaise(m.approvalLimitPaise)}</td>
              <td className="text-right">{m.id !== me?.user.id ? <Button size="sm" variant="ghost" onClick={() => remove.mutate(m.id)}><Trash2 className="h-3.5 w-3.5" aria-hidden /> Remove</Button> : <span className="text-[11px] text-ink-2">you</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      {(q.data?.invites.length ?? 0) > 0 ? (
        <div className="border-t border-line px-5 py-4">
          <p className="text-label uppercase tracking-[0.06em] text-ink-2">Pending invitations</p>
          <ul className="mt-1 flex flex-col gap-1">{q.data?.invites.map((i) => <li key={i.id} className="text-body-sm text-ink-2">{i.email} · {i.role.replace('_', ' ')} · expires {new Date(i.expiresAt).toLocaleDateString('en-IN')}</li>)}</ul>
        </div>
      ) : null}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title="Invite a teammate"
          description="They will join with the role and approval limit you set here."
          footer={inviteLink ? <div className="flex justify-end"><Button variant="primary" onClick={() => navigator.clipboard.writeText(`${window.location.origin}${inviteLink}`).then(() => push('Invite link copied.'))}><Copy className="h-4 w-4" /> Copy invite link</Button></div> : <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" loading={invite.isPending} onClick={() => { setError(null); invite.mutate(); }}>Send invitation</Button></div>}
        >
          {inviteLink ? (
            <Input readOnly value={`${window.location.origin}${inviteLink}`} onFocus={(e) => e.currentTarget.select()} aria-label="Invite link" />
          ) : (
            <div className="flex flex-col gap-3">
              <Field label="Email" htmlFor="inv-email" required><Input id="inv-email" type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></Field>
              <Field label="Role" htmlFor="inv-role" required>
                <Select id="inv-role" value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}>
                  <option value="finance_admin">Finance admin</option>
                  <option value="approver">Approver</option>
                  <option value="developer">Developer</option>
                  <option value="auditor">Auditor</option>
                </Select>
              </Field>
              <Field label="Approval limit (INR)" htmlFor="inv-limit" hint="0 means unlimited. Approvers cannot approve above this."><Input id="inv-limit" type="number" min="0" value={form.approvalLimitPaise / 100} onChange={(e) => setForm((f) => ({ ...f, approvalLimitPaise: Math.round(Number(e.target.value) * 100) }))} /></Field>
              {error ? <p className="text-body-sm text-declined">{error}</p> : null}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}

function Webhooks() {
  const qc = useQueryClient();
  const { push } = useToast();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState('https://example.com/hooks/kosha');
  const [events, setEvents] = useState<string[]>(['decision', 'freeze']);
  const [secret, setSecret] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['webhooks'], queryFn: () => api<{ items: Array<{ id: number; url: string; events: string[]; status: string; secretPrefix: string; createdAt: string }>; deliveries: Array<{ id: number; event: string; status: string; responseCode: number | null; createdAt: string }> }>('/webhooks') });

  const create = useMutation({
    mutationFn: () => api<{ secret: string }>('/webhooks', { method: 'POST', body: { url, events } }),
    onSuccess: (res) => {
      setSecret(res.secret);
      qc.invalidateQueries({ queryKey: ['webhooks'] });
    },
    onError: (err) => setError(err instanceof ApiError ? err.message : 'Could not create the webhook.'),
  });
  const remove = useMutation({
    mutationFn: (id: number) => api(`/webhooks/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      push('Webhook removed.');
      qc.invalidateQueries({ queryKey: ['webhooks'] });
    },
  });

  if (q.isLoading) return <Skeleton className="h-64 w-full" />;
  if (q.isError) return <ErrorState onRetry={() => q.refetch()} />;
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
      <section className="rounded-xl border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-h3 text-ink">Webhooks</h2>
          <Button size="sm" variant="primary" onClick={() => { setOpen(true); setSecret(null); setError(null); }}><Plus className="h-4 w-4" aria-hidden /> Add endpoint</Button>
        </div>
        {(q.data?.items.length ?? 0) === 0 ? <p className="px-5 py-8 text-body-sm text-ink-2">No endpoints yet. Add one to receive decision, approval, freeze and expiry events.</p> : (
          <ul className="divide-y divide-line">
            {q.data?.items.map((w) => (
              <li key={w.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div className="min-w-0"><p className="truncate font-mono text-[12px] text-ink">{w.url}</p><p className="mt-0.5 text-[11px] text-ink-2">{w.events.join(', ')} · secret {w.secretPrefix}…</p></div>
                <Button size="sm" variant="ghost" onClick={() => remove.mutate(w.id)}>Remove</Button>
              </li>
            ))}
          </ul>
        )}
        <div className="border-t border-line px-5 py-4">
          <p className="text-label uppercase tracking-[0.06em] text-ink-2">Recent deliveries</p>
          {(q.data?.deliveries.length ?? 0) === 0 ? <p className="mt-1 text-body-sm text-ink-2">No deliveries yet.</p> : (
            <ul className="mt-1 flex flex-col gap-1">{q.data?.deliveries.slice(0, 8).map((d) => <li key={d.id} className="flex justify-between text-body-sm"><span className="font-mono text-[12px] text-ink">{d.event}</span><span className={d.status === 'delivered' ? 'text-approved' : 'text-declined'}>{d.status}{d.responseCode ? ` · ${d.responseCode}` : ''}</span></li>)}</ul>
          )}
        </div>
      </section>

      <aside className="rounded-xl border border-line bg-surface-2/60 p-5">
        <h2 className="text-h3 text-ink">Verifying deliveries</h2>
        <p className="mt-1 text-body-sm text-ink-2">Each delivery carries an <code className="font-mono">X-Kosha-Signature</code> header: an HMAC-SHA256 of the raw body using the endpoint secret. Compare it in constant time.</p>
      </aside>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          title={secret ? 'Store this signing secret' : 'Add a webhook endpoint'}
          description={secret ? 'Shown once. Use it to verify X-Kosha-Signature.' : 'Kosha posts JSON events and retries failed deliveries.'}
          footer={secret ? <div className="flex justify-end"><Button variant="primary" onClick={() => navigator.clipboard.writeText(secret).then(() => push('Secret copied.'))}>Copy secret</Button></div> : <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button><Button variant="primary" loading={create.isPending} disabled={events.length === 0} onClick={() => { setError(null); create.mutate(); }}>Add endpoint</Button></div>}
        >
          {secret ? <code className="break-all rounded-md border border-line bg-surface-2 p-3 font-mono text-[12px]">{secret}</code> : (
            <div className="flex flex-col gap-3">
              <Field label="Endpoint URL" htmlFor="wh-url" required><Input id="wh-url" value={url} onChange={(e) => setUrl(e.target.value)} /></Field>
              <div>
                <p className="mb-1 text-label uppercase tracking-wide text-ink-2">Events</p>
                {['decision', 'approval', 'freeze', 'expiry'].map((ev) => (
                  <Checkbox key={ev} id={`ev-${ev}`} checked={events.includes(ev)} onCheckedChange={() => setEvents((x) => (x.includes(ev) ? x.filter((y) => y !== ev) : [...x, ev]))} label={ev} />
                ))}
              </div>
              {error ? <p className="text-body-sm text-declined">{error}</p> : null}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function Account() {
  const { me, theme, setTheme, logout } = useAuth();
  return (
    <section className="max-w-2xl rounded-xl border border-line bg-surface p-5 md:p-6">
      <h2 className="text-h3 text-ink">Account</h2>
      <p className="mt-1 text-body-sm text-ink-2">Your profile and interface preferences.</p>
      <div className="mt-5 flex flex-col gap-4 border-t border-line pt-5">
        <dl className="grid gap-4 sm:grid-cols-3">
          <div><dt className="text-label uppercase tracking-[0.06em] text-ink-2">Name</dt><dd className="mt-0.5 text-body text-ink">{me?.user.name}</dd></div>
          <div><dt className="text-label uppercase tracking-[0.06em] text-ink-2">Email</dt><dd className="mt-0.5 truncate text-body text-ink">{me?.user.email}</dd></div>
          <div><dt className="text-label uppercase tracking-[0.06em] text-ink-2">Role</dt><dd className="mt-0.5 text-body capitalize text-ink">{me?.role?.replace('_', ' ') ?? 'Platform admin'}</dd></div>
        </dl>
        <div className="flex items-center justify-between gap-4 rounded-lg border border-line bg-surface-2/40 px-4 py-3">
          <div className="min-w-0"><p className="text-body-sm font-semibold text-ink">Dark interface</p><p className="text-[12px] leading-4 text-ink-2">The receipt uses the same tokens either way.</p></div>
          <Switch checked={theme === 'dark'} onCheckedChange={(v) => setTheme(v ? 'dark' : 'light')} label="Dark interface" srOnly id="dark-mode" />
        </div>
        <div className="flex gap-2"><Link to="/forgot-password"><Button>Reset password</Button></Link><Button variant="destructive" onClick={() => logout()}>Sign out</Button></div>
      </div>
    </section>
  );
}

function Data() {
  const { push } = useToast();
  const [password, setPassword] = useState('');
  return (
    <section className="max-w-2xl rounded-xl border border-line bg-surface p-5 md:p-6">
      <h2 className="text-h3 text-ink">Data</h2>
      <p className="mt-1 text-body-sm leading-5 text-ink-2">Export everything, or reset the demo organisation to its seeded state. Resetting deletes and recreates the demo data; your account password stays the same.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button
          onClick={async () => {
            try {
              await download('/org/export', 'kosha-org-export.json');
              push('Organisation exported.');
            } catch {
              push('Export failed.', 'error');
            }
          }}
        >
          <Download className="h-4 w-4" aria-hidden /> Export JSON
        </Button>
        <Input id="reset-password" aria-label="Password to reset demo data" type="password" placeholder="Password to reset" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full sm:w-56" />
        <Button
          variant="destructive"
          onClick={async () => {
            if (!window.confirm('Reset the demo organisation? All current demo decisions, mandates and ledger entries will be replaced.')) return;
            try {
              await api('/org/reset-demo', { method: 'POST', body: { password } });
              push('Demo data reset. Sign in again if your session expired.');
              window.location.href = '/app';
            } catch (err) {
              push(err instanceof ApiError ? err.message : 'Reset failed.', 'error');
            }
          }}
        >
          Reset demo data
        </Button>
      </div>
    </section>
  );
}
