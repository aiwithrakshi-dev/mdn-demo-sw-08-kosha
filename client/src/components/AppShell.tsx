/*!
 * Kosha · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Activity,
  AlertTriangle,
  BadgeCheck,
  Bell,
  BookOpen,
  Building2,
  ChevronDown,
  CreditCard,
  FlaskConical,
  Gauge,
  KeyRound,
  LayoutGrid,
  LogOut,
  Menu,
  Moon,
  MoreHorizontal,
  ReceiptText,
  ScrollText,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Store,
  Sun,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/core';
import { Credit, Seal, WhatsAppButton } from '@/components/ui/domain';
import { Dialog, DialogContent, Sheet, Tooltip } from '@/components/ui/overlays';
import { KillSwitchDialog } from '@/components/KillSwitch';
import { initials } from '@/lib/api';
import { Watermark } from '@/components/Watermark';

const NAV = [
  { to: '/app', label: 'Live', icon: Gauge, end: true },
  { to: '/app/approvals', label: 'Approvals', icon: BadgeCheck, badge: true },
  { to: '/app/agents', label: 'Agents', icon: KeyRound },
  { to: '/app/mandates', label: 'Mandates', icon: ScrollText },
  { to: '/app/decisions', label: 'Decisions', icon: ReceiptText },
  { to: '/app/wallets', label: 'Wallets', icon: Wallet },
  { to: '/app/ledger', label: 'Ledger', icon: BookOpen },
];

const OPS = [
  { to: '/app/merchants', label: 'Merchants', icon: Store },
  { to: '/app/anomalies', label: 'Anomalies', icon: AlertTriangle },
  { to: '/app/incidents', label: 'Incidents', icon: ShieldAlert },
  { to: '/app/playground', label: 'Playground', icon: FlaskConical },
  { to: '/app/reports', label: 'Reports', icon: LayoutGrid },
  { to: '/app/activity', label: 'Activity', icon: Activity },
];

function Logo({ compact }: { compact?: boolean }) {
  return (
    <Link to="/app" className="flex items-center gap-2.5" aria-label="Kosha home">
      <Seal word="K" size={compact ? 30 : 34} tone="primary" ring="KOSHA · SPEND CONTROL · KOSHA · SPEND CONTROL ·" />
      <span className={cn('text-h2 font-extrabold tracking-tight text-ink', compact && 'sr-only')}>Kosha</span>
    </Link>
  );
}

export function AppShell() {
  const { me, logout, theme, setTheme } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileMore, setMobileMore] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [killOpen, setKillOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [demoDismissed, setDemoDismissed] = useState(() => localStorage.getItem('kosha-demo-dismissed') === '1');

  const stats = useQuery({ queryKey: ['stats'], queryFn: () => api<{ waitingApprovals: number }>('/decisions/stats'), refetchInterval: 30000 });
  const notifications = useQuery({ queryKey: ['notifications'], queryFn: () => api<{ items: Array<{ id: number; title: string; body: string; href: string | null; readAt: string | null; createdAt: string }>; unread: number }>('/notifications'), refetchInterval: 30000 });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const canKillAll = me?.role === 'owner' || me?.role === 'finance_admin';
  const canKillAgent = canKillAll || me?.role === 'approver' || me?.role === 'developer';

  const renderNav = (items: typeof NAV) =>
    items.map((item) => {
      const Icon = item.icon;
      return (
        <NavLink
          key={item.to}
          to={item.to}
          end={item.end}
          className={({ isActive }) =>
            cn(
              'group relative flex h-9 items-center gap-3 rounded-md px-3 text-body-sm font-medium transition-colors',
              isActive ? 'bg-surface-2 text-ink' : 'text-ink-2 hover:bg-surface-2 hover:text-ink',
            )
          }
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden />
          <span className={cn('flex-1', collapsed && 'sr-only')}>{item.label}</span>
          {item.badge && (stats.data?.waitingApprovals ?? 0) > 0 ? (
            <span className={cn('flex h-5 min-w-5 items-center justify-center rounded-full bg-waiting px-1.5 text-[10px] font-bold leading-none text-white', collapsed && 'absolute right-0.5 top-0.5 h-4 min-w-4 px-1')} aria-label={`${stats.data?.waitingApprovals} waiting`}>
              {stats.data!.waitingApprovals}
            </span>
          ) : null}
        </NavLink>
      );
    });

  return (
    <div className="flex min-h-screen bg-paper">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-md focus:bg-surface focus:px-4 focus:py-2">Skip to content</a>

      <aside className={cn('sticky top-0 hidden h-screen shrink-0 flex-col border-r border-line bg-paper transition-[width] duration-150 md:flex', collapsed ? 'w-[72px]' : 'w-[236px]')}>
        <div className="flex h-14 items-center justify-between border-b border-line px-4">
          <Logo compact={collapsed} />
          <button className="rounded-sm p-1 text-ink-2 hover:bg-surface-2" onClick={() => setCollapsed((v) => !v)} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
            <Menu className="h-4 w-4" />
          </button>
        </div>
        <nav className="scroll-x flex flex-1 flex-col gap-6 overflow-y-auto px-3 py-5" aria-label="Main navigation">
          <div className="flex flex-col gap-0.5">
            {!collapsed ? <p className="mb-1.5 px-3 text-label uppercase tracking-[0.08em] text-ink-2">Spend</p> : null}
            {renderNav(NAV)}
          </div>
          <div className="flex flex-col gap-0.5">
            {!collapsed ? <p className="mb-1.5 px-3 text-label uppercase tracking-[0.08em] text-ink-2">Operations</p> : null}
            {renderNav(OPS)}
          </div>
          <div className="flex flex-col gap-0.5">
            {!collapsed ? <p className="mb-1.5 px-3 text-label uppercase tracking-[0.08em] text-ink-2">Workspace</p> : null}
            <NavLink to="/app/design-system" className={({ isActive }) => cn('flex h-9 items-center gap-3 rounded-md px-3 text-body-sm text-ink-2 hover:bg-surface-2 hover:text-ink', isActive && 'bg-surface-2 text-ink')}>
              <LayoutGrid className="h-4 w-4" aria-hidden />
              <span className={cn(collapsed && 'sr-only')}>Design system</span>
            </NavLink>
            <NavLink to="/app/settings/organisation" className={({ isActive }) => cn('flex h-9 items-center gap-3 rounded-md px-3 text-body-sm text-ink-2 hover:bg-surface-2 hover:text-ink', isActive && 'bg-surface-2 text-ink')}>
              <Settings className="h-4 w-4" aria-hidden />
              <span className={cn(collapsed && 'sr-only')}>Settings</span>
            </NavLink>
            <NavLink to="/app/about" className={({ isActive }) => cn('flex h-9 items-center gap-3 rounded-md px-3 text-body-sm text-ink-2 hover:bg-surface-2 hover:text-ink', isActive && 'bg-surface-2 text-ink')}>
              <Building2 className="h-4 w-4" aria-hidden />
              <span className={cn(collapsed && 'sr-only')}>About</span>
            </NavLink>
          </div>
        </nav>
        <div className="border-t border-line px-3 py-4">
          {collapsed ? (
            <Tooltip content="Design & developed by mydesignnexus — https://www.mydesignnexus.in/">
              <a href="https://www.mydesignnexus.in/" target="_blank" rel="noopener noreferrer" className="flex h-8 w-8 items-center justify-center rounded-md text-ink-2 hover:bg-surface-2" aria-label="Design & developed by mydesignnexus — opens in a new tab">
                <BadgeCheck className="h-4 w-4" />
              </a>
            </Tooltip>
          ) : (
            <Credit className="px-1 text-[11px] leading-[18px]" />
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {me?.demoMode && !demoDismissed ? (
          <div className="flex items-center justify-between gap-3 border-b border-info/25 bg-info/[0.07] px-4 py-2 text-body-sm text-info md:px-6 lg:px-8">
            <p className="flex min-w-0 items-center gap-2">
              <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />
              <span className="min-w-0"><span className="sm:hidden">Demo workspace: simulated money.</span><span className="hidden sm:inline">Demo workspace: simulated money, nothing is charged.</span></span>{' '}
              <Link to="/docs" className="shrink-0 whitespace-nowrap underline">Read the docs</Link>
            </p>
            <button
              className="rounded-sm p-1 hover:bg-info/10"
              onClick={() => {
                localStorage.setItem('kosha-demo-dismissed', '1');
                setDemoDismissed(true);
              }}
              aria-label="Dismiss demo notice"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        ) : null}

        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-paper/95 px-4 backdrop-blur md:px-6 lg:px-8">
          <div className="flex items-center gap-2 md:hidden">
            <Logo />
          </div>
          <button
            onClick={() => setCommandOpen(true)}
            className="hidden h-9 w-[300px] items-center gap-2 rounded-md border border-line bg-surface px-3 text-left text-body-sm text-ink-2 hover:border-ink-2/40 md:flex"
            aria-label="Open command menu"
          >
            <Search className="h-4 w-4" aria-hidden />
            <span className="flex-1">Search or jump to…</span>
            <kbd className="rounded-sm border border-line px-1 font-mono text-[10px]">⌘K</kbd>
          </button>
          <div className="flex items-center gap-1.5">
            {canKillAgent ? (
              <Button variant="secondary" size="sm" onClick={() => setKillOpen(true)} className="border-declined/40 text-declined hover:bg-declined/10">
                <ShieldAlert className="h-4 w-4" aria-hidden />
                <span className="hidden sm:inline">Kill switch</span>
                <span className="sm:hidden">Freeze</span>
              </Button>
            ) : null}
            <button
              onClick={() => setNotifOpen(true)}
              className="relative flex h-9 w-9 items-center justify-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink"
              aria-label={`Notifications${notifications.data?.unread ? `, ${notifications.data.unread} unread` : ''}`}
            >
              <Bell className="h-4 w-4" />
              {(notifications.data?.unread ?? 0) > 0 ? <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary" /> : null}
            </button>
            <button
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              className="flex h-9 w-9 items-center justify-center rounded-md text-ink-2 hover:bg-surface-2 hover:text-ink"
              aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} theme`}
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <UserMenu />
          </div>
        </header>

        <main id="main" className="flex-1 pb-28 pt-6 md:pb-12 md:pt-8">
          <div className="page-wrap">
            <Outlet />
          </div>
        </main>
        <footer className="hidden border-t border-line md:block">
          <div className="page-wrap flex items-center justify-between gap-4 py-3.5">
            <Credit />
            <p className="text-body-sm text-ink-2">WhatsApp Contact: <a className="underline underline-offset-2" href="tel:+918861241984">+91 8861 241984</a></p>
          </div>
        </footer>
      </div>

      <nav className="fixed bottom-0 left-0 right-0 z-30 flex h-16 items-stretch justify-around border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden" aria-label="Mobile navigation">
        {[
          { to: '/app', label: 'Live', icon: Gauge, end: true },
          { to: '/app/approvals', label: 'Approvals', icon: BadgeCheck },
          { to: '/app/agents', label: 'Agents', icon: KeyRound },
          { to: '/app/decisions', label: 'Receipts', icon: ReceiptText },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => cn('flex min-w-11 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium', isActive ? 'text-primary' : 'text-ink-2')}>
              <Icon className="h-5 w-5" aria-hidden />
              {item.label}
            </NavLink>
          );
        })}
        <button onClick={() => setMobileMore(true)} className="flex min-w-11 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium text-ink-2" aria-label="More navigation">
          <MoreHorizontal className="h-5 w-5" aria-hidden />
          More
        </button>
      </nav>

      <Sheet open={mobileMore} onOpenChange={setMobileMore} title="More" side="bottom">
        <div className="grid grid-cols-2 gap-1">
          {[...OPS, { to: '/app/wallets', label: 'Wallets', icon: Wallet }, { to: '/app/ledger', label: 'Ledger', icon: BookOpen }, { to: '/app/mandates', label: 'Mandates', icon: ScrollText }, { to: '/app/settings/organisation', label: 'Settings', icon: Settings }, { to: '/app/design-system', label: 'Design system', icon: LayoutGrid }, { to: '/app/about', label: 'About', icon: Building2 }].map((item) => {
            const Icon = item.icon;
            return (
              <Link key={item.to} to={item.to} onClick={() => setMobileMore(false)} className="flex h-11 items-center gap-2 rounded-md px-3 text-body-sm text-ink hover:bg-surface-2">
                <Icon className="h-4 w-4 text-ink-2" aria-hidden />
                {item.label}
              </Link>
            );
          })}
        </div>
        <div className="mt-4 border-t border-line pt-4">
          <Credit />
          <p className="mt-2 text-body-sm text-ink-2">WhatsApp Contact: +91 8861 241984</p>
        </div>
      </Sheet>

      <CommandMenu open={commandOpen} onOpenChange={setCommandOpen} />
      <KillSwitchDialog open={killOpen} onOpenChange={setKillOpen} canFreezeAll={!!canKillAll} />

      <Dialog open={notifOpen} onOpenChange={setNotifOpen}>
        <DialogContent title="Notifications" description="Approvals, freezes and mandate changes from this workspace." size="sm">
          {(notifications.data?.items.length ?? 0) === 0 ? (
            <p className="text-body-sm text-ink-2">Nothing new. Approvals and freezes will appear here.</p>
          ) : (
            <ul className="flex flex-col divide-y divide-line">
              {notifications.data!.items.map((n) => (
                <li key={n.id} className="py-3">
                  <Link to={n.href ?? '/app'} onClick={() => setNotifOpen(false)} className="block">
                    <p className="text-body-sm font-semibold text-ink">{n.title}</p>
                    <p className="text-body-sm text-ink-2">{n.body}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>

      <Watermark />
      <WhatsAppButton />
    </div>
  );
}

function UserMenu() {
  const { me, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  if (!me) return null;
  return (
    <div className="relative">
      <button onClick={() => setOpen((v) => !v)} className="flex h-9 items-center gap-2 rounded-md px-1.5 hover:bg-surface-2" aria-label="Open user menu" aria-expanded={open}>
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-[11px] font-bold text-primary">{initials(me.user.name)}</span>
        <ChevronDown className="hidden h-3.5 w-3.5 text-ink-2 sm:block" aria-hidden />
      </button>
      {open ? (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden />
          <div className="absolute right-0 top-11 z-50 w-[240px] rounded-lg border border-line bg-surface p-1 shadow-2">
            <div className="border-b border-line px-3 py-2">
              <p className="truncate text-body-sm font-semibold text-ink">{me.user.name}</p>
              <p className="truncate text-body-sm text-ink-2">{me.user.email}</p>
              <p className="mt-1 text-label uppercase tracking-wide text-ink-2">{me.role?.replace('_', ' ') ?? 'platform admin'}</p>
            </div>
            <Link to="/app/settings/account" onClick={() => setOpen(false)} className="flex h-9 items-center gap-2 rounded-md px-3 text-body-sm text-ink hover:bg-surface-2">
              <Settings className="h-4 w-4" /> Account settings
            </Link>
            <Link to="/app/about" onClick={() => setOpen(false)} className="flex h-9 items-center gap-2 rounded-md px-3 text-body-sm text-ink hover:bg-surface-2">
              <Users className="h-4 w-4" /> Credits and contact
            </Link>
            <button
              onClick={async () => {
                await logout();
                navigate('/');
              }}
              className="flex h-9 w-full items-center gap-2 rounded-md px-3 text-body-sm text-ink hover:bg-surface-2"
            >
              <LogOut className="h-4 w-4" /> Sign out
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}

const COMMANDS = [
  { to: '/app', label: 'Live spend feed' },
  { to: '/app/approvals', label: 'Approvals inbox' },
  { to: '/app/agents', label: 'Agents' },
  { to: '/app/mandates', label: 'Mandates' },
  { to: '/app/mandates/new', label: 'New mandate' },
  { to: '/app/decisions', label: 'Decisions and receipts' },
  { to: '/app/wallets', label: 'Wallets and virtual cards' },
  { to: '/app/ledger', label: 'Ledger' },
  { to: '/app/merchants', label: 'Merchants' },
  { to: '/app/anomalies', label: 'Anomalies' },
  { to: '/app/incidents', label: 'Incidents' },
  { to: '/app/playground', label: 'Playground' },
  { to: '/app/reports', label: 'Reports' },
  { to: '/app/activity', label: 'Activity' },
  { to: '/docs', label: 'Docs: API and MCP' },
  { to: '/guides', label: 'Guides: feature clips' },
  { to: '/app/settings/team', label: 'Settings: team' },
  { to: '/app/settings/webhooks', label: 'Settings: webhooks' },
];

function CommandMenu({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const filtered = COMMANDS.filter((c) => c.label.toLowerCase().includes(query.toLowerCase()));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Command menu" description="Jump to any screen. Press Ctrl or Cmd + K anywhere." size="sm">
        <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type a screen name…" className="mb-3 h-10 w-full rounded-md border border-line bg-surface px-3 text-body-sm" aria-label="Search screens" />
        <ul className="flex flex-col gap-0.5">
          {filtered.map((c) => (
            <li key={c.to}>
              <button
                className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-body-sm text-ink hover:bg-surface-2"
                onClick={() => {
                  onOpenChange(false);
                  navigate(c.to);
                }}
              >
                <ChevronDown className="h-3 w-3 -rotate-90 text-ink-2" aria-hidden /> {c.label}
              </button>
            </li>
          ))}
          {filtered.length === 0 ? <li className="px-3 py-2 text-body-sm text-ink-2">No screen matches “{query}”.</li> : null}
        </ul>
      </DialogContent>
    </Dialog>
  );
}
