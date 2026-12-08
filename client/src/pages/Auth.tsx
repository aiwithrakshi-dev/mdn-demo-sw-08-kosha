/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, KeyRound } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { Button, Field, Input } from '@/components/ui/core';
import { Credit, Seal } from '@/components/ui/domain';
import { VaultGate } from '@/components/VaultGate';
import { CREDIT } from '@kosha/shared';

const DEMO = [
  { email: 'owner@brightline.demo', role: 'Owner', limit: 'Unlimited' },
  { email: 'finance@brightline.demo', role: 'Finance admin', limit: '₹5,00,000' },
  { email: 'approver@brightline.demo', role: 'Approver', limit: '₹50,000' },
  { email: 'dev@brightline.demo', role: 'Developer', limit: 'None' },
  { email: 'audit@brightline.demo', role: 'Auditor', limit: 'None' },
  { email: 'admin@kosha.demo', role: 'Platform admin', limit: 'Admin console' },
];

type Kind = 'login' | 'signup' | 'forgot' | 'reset' | 'invite';

export default function AuthPages({ kind }: { kind: Kind }) {
  return (
    <div className="grid min-h-screen bg-paper lg:grid-cols-[1fr_0.9fr]">
      <div className="flex flex-col px-5 py-6 sm:px-8 md:px-10 lg:px-12">
        <Link to="/" className="flex items-center gap-2.5 self-start" aria-label="Kosha home">
          <Seal word="K" size={34} tone="primary" ring="KOSHA · SPEND CONTROL · KOSHA · SPEND CONTROL ·" />
          <span className="text-h2 font-extrabold text-ink">Kosha</span>
        </Link>
        <div className="flex flex-1 items-center justify-center py-8">
          <div className="w-full max-w-[420px]">
            {kind === 'login' ? <Login /> : null}
            {kind === 'signup' ? <Signup /> : null}
            {kind === 'forgot' ? <Forgot /> : null}
            {kind === 'reset' ? <Reset /> : null}
            {kind === 'invite' ? <Invite /> : null}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
          <Credit />
          <p className="text-body-sm text-ink-2">WhatsApp Contact: <a href={CREDIT.contact.tel} className="underline underline-offset-2">{CREDIT.contact.whatsapp}</a></p>
        </div>
      </div>
      <div className="relative hidden overflow-hidden border-l border-line bg-surface-2/50 lg:block">
        <div className="absolute inset-0 flex flex-col justify-between p-10">
          <p className="text-label uppercase tracking-[0.06em] text-ink-2">Spend controls for AI agents</p>
          <VaultGate className="h-[420px] w-full" />
          <div>
            <p className="max-w-[40ch] text-h2 text-ink">A signed mandate, a real-time decision, and a receipt that explains why.</p>
            <p className="mt-2 text-body-sm text-ink-2">Simulated money in this demo. Nothing is charged.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Login() {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const demo = params.get('demo') === '1';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setFields({});
    try {
      await api('/auth/login', { method: 'POST', body: { email, password } });
      await refresh();
      navigate(params.get('next') ?? '/app');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFields(err.fields ?? {});
      } else setError('Could not sign in. Try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="text-h1 text-ink">Sign in to Kosha</h1>
      <p className="mt-1 text-body text-ink-2">Your workspace, your agents, your rules.</p>
      {demo ? <p className="mt-3 rounded-md border border-info/30 bg-info/10 px-3 py-2 text-body-sm text-info">Demo mode: pick an account below. Every account uses the password Demo@12345.</p> : null}
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
        <Field label="Work email" htmlFor="email" error={fields.email} required>
          <Input id="email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" required />
        </Field>
        <Field label="Password" htmlFor="password" error={fields.password} required>
          <div className="relative">
            <Input id="password" type={show ? 'text' : 'password'} autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-sm p-1 text-ink-2 hover:text-ink" aria-label={show ? 'Hide password' : 'Show password'}>
              {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        {error ? <p className="text-body-sm text-declined" role="alert">{error}</p> : null}
        <div className="flex items-center justify-end">
          <Link to="/forgot-password" className="text-body-sm font-semibold text-primary hover:underline">Forgot password?</Link>
        </div>
        <Button type="submit" variant="primary" size="lg" loading={loading} className="w-full">Sign in</Button>
      </form>

      <div className="mt-6 border-t border-line pt-5">
        <p className="mb-2 text-label uppercase tracking-[0.06em] text-ink-2">Try a demo account</p>
        <div className="grid gap-1.5 sm:grid-cols-2">
          {DEMO.map((d) => (
            <button
              key={d.email}
              type="button"
              onClick={() => {
                setEmail(d.email);
                setPassword('Demo@12345');
                setError(null);
              }}
              className="flex flex-col items-start gap-0.5 rounded-md border border-line bg-surface px-3 py-2.5 text-left transition-colors hover:border-primary hover:bg-surface-2"
            >
              <span className="text-body-sm font-semibold text-ink">{d.role}</span>
              <span className="text-[12px] text-ink-2">{d.email}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="mt-5 text-body-sm text-ink-2">New to Kosha? <Link to="/signup" className="font-semibold text-primary">Create your organisation</Link></p>
    </div>
  );
}

function Signup() {
  const { refresh } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: '', email: '', organisation: '', password: '' });
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setFields({});
    try {
      await api('/auth/signup', { method: 'POST', body: form });
      await refresh();
      navigate('/app');
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFields(err.fields ?? {});
      } else setError('Could not create the account.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="text-h1 text-ink">Create your organisation</h1>
      <p className="mt-1 text-body text-ink-2">A wallet, a signing key and your first owner account, ready in a minute.</p>
      <form onSubmit={submit} className="mt-6 flex flex-col gap-4" noValidate>
        <Field label="Your name" htmlFor="name" error={fields.name} required><Input id="name" value={form.name} onChange={set('name')} autoComplete="name" required /></Field>
        <Field label="Work email" htmlFor="email" error={fields.email} required><Input id="email" type="email" value={form.email} onChange={set('email')} autoComplete="email" required /></Field>
        <Field label="Organisation" htmlFor="org" error={fields.organisation} required><Input id="org" value={form.organisation} onChange={set('organisation')} required /></Field>
        <Field label="Password" htmlFor="password" error={fields.password} hint="At least 10 characters with a letter and a number." required>
          <Input id="password" type="password" value={form.password} onChange={set('password')} autoComplete="new-password" required />
        </Field>
        {error ? <p className="text-body-sm text-declined" role="alert">{error}</p> : null}
        <Button type="submit" variant="primary" size="lg" loading={loading}>Create organisation <ArrowRight className="h-4 w-4" aria-hidden /></Button>
      </form>
      <p className="mt-4 text-body-sm text-ink-2">Already have an account? <Link to="/login" className="font-semibold text-primary">Sign in</Link></p>
    </div>
  );
}

function Forgot() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  return (
    <div>
      <h1 className="text-h1 text-ink">Reset your password</h1>
      <p className="mt-1 text-body text-ink-2">We will send a single-use link that expires in 30 minutes.</p>
      {sent ? (
        <div className="mt-6 flex flex-col gap-3 rounded-xl border border-line bg-surface p-5">
          <p className="text-body text-ink">If that email has an account, a reset link is on its way.</p>
          {sent !== 'none' ? (
            <div className="rounded-md border border-info/30 bg-info/10 p-3">
              <p className="text-body-sm text-info">Demo mode: this link would be emailed.</p>
              <Link to={sent} className="mt-1 block break-all font-mono text-[12px] text-primary underline">Open the reset link</Link>
            </div>
          ) : null}
          <Link to="/login" className="text-body-sm font-semibold text-primary">Back to sign in</Link>
        </div>
      ) : (
        <form
          className="mt-6 flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setLoading(true);
            try {
              const res = await api<{ demoLink?: string }>('/auth/forgot-password', { method: 'POST', body: { email } });
              setSent(res.demoLink ?? 'none');
            } finally {
              setLoading(false);
            }
          }}
        >
          <Field label="Work email" htmlFor="email" required><Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
          <Button type="submit" variant="primary" loading={loading}>Send reset link</Button>
          <Link to="/login" className="text-body-sm text-ink-2">Back to sign in</Link>
        </form>
      )}
    </div>
  );
}

function Reset() {
  const { token } = useParams();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  return (
    <div>
      <h1 className="text-h1 text-ink">Choose a new password</h1>
      {done ? (
        <div className="mt-6 flex flex-col gap-3">
          <p className="text-body text-ink">Your password is updated and every other session is signed out.</p>
          <Button variant="primary" onClick={() => navigate('/login')}>Sign in</Button>
        </div>
      ) : (
        <form
          className="mt-6 flex flex-col gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (password !== confirm) return setError('The two passwords do not match.');
            try {
              await api('/auth/reset-password', { method: 'POST', body: { token, password } });
              setDone(true);
            } catch (err) {
              setError(err instanceof ApiError ? err.message : 'Could not reset the password.');
            }
          }}
        >
          <Field label="New password" htmlFor="password" hint="At least 10 characters with a letter and a number." required>
            <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
          </Field>
          <Field label="Confirm password" htmlFor="confirm" error={error ?? undefined} required>
            <Input id="confirm" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
          </Field>
          <Button type="submit" variant="primary">Set new password</Button>
        </form>
      )}
    </div>
  );
}

function Invite() {
  const { token } = useParams();
  const navigate = useNavigate();
  const { refresh } = useAuth();
  const [invite, setInvite] = useState<{ email: string; role: string; orgName: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    api<{ email: string; role: string; orgName: string }>(`/auth/invite/${token}`).then(setInvite).catch((err) => setError(err.message));
  }, [token]);

  if (error) return <div><h1 className="text-h1 text-ink">Invitation problem</h1><p className="mt-2 text-body text-ink-2">{error}</p><Link to="/login" className="mt-4 inline-block text-body-sm font-semibold text-primary">Sign in instead</Link></div>;
  if (!invite) return <p className="text-body text-ink-2">Checking your invitation…</p>;

  return (
    <div>
      <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-label text-ink-2"><KeyRound className="h-3.5 w-3.5" /> Invitation</span>
      <h1 className="mt-3 text-h1 text-ink">Join {invite.orgName}</h1>
      <p className="mt-1 text-body text-ink-2">You are invited as {invite.role.replace('_', ' ')} for {invite.email}.</p>
      <form
        className="mt-6 flex flex-col gap-4"
        onSubmit={async (e) => {
          e.preventDefault();
          try {
            await api('/auth/accept-invite', { method: 'POST', body: { token, name, password } });
            await refresh();
            navigate('/app');
          } catch (err) {
            setError(err instanceof ApiError ? err.message : 'Could not accept the invitation.');
          }
        }}
      >
        <Field label="Your name" htmlFor="name"><Input id="name" value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Choose a password" htmlFor="password" hint="At least 10 characters with a letter and a number." required>
          <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
        </Field>
        {error ? <p className="text-body-sm text-declined" role="alert">{error}</p> : null}
        <Button type="submit" variant="primary">Accept invitation</Button>
      </form>
    </div>
  );
}
