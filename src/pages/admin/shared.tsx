import { useState, type ReactNode } from 'react'
import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BarChart3, Briefcase, Building2, ClipboardList, CreditCard, Crown, Gauge, Gem, Handshake, LayoutDashboard, LogOut, Menu, PanelLeftClose, PanelLeftOpen,
  ScrollText, Settings, Sparkles, Truck, Users, UsersRound, X,
} from 'lucide-react'
import { useApp } from '../../data/store'
import type { StaffRole } from '../../data/types'
import { ROLE_LABEL } from '../../data/opsSeed'
import { Logo, ThemeToggle } from '../../components/Layout'
import { AccessDenied, Button, Card, Modal, SimLabel, Textarea, useUI } from '../../components/ui'
import { cx } from '../../lib/format'
import { downloadFile } from '../../lib/download'

export type AdminArea = 'overview' | 'members' | 'corporates' | 'plans' | 'benefits' | 'services' | 'requests' | 'dispatch' | 'visitors' | 'executives' | 'partners' | 'payments' | 'reports' | 'audit' | 'settings'

const ALL: StaffRole[] = ['super_admin', 'ops_supervisor', 'finance', 'compliance', 'corporate_admin']
export const ACCESS: Record<AdminArea, StaffRole[]> = {
  overview: ALL,
  members: ['super_admin', 'ops_supervisor', 'finance', 'compliance'],
  corporates: ['super_admin', 'corporate_admin', 'finance'],
  plans: ['super_admin', 'finance', 'compliance'],
  benefits: ['super_admin', 'finance', 'compliance'],
  services: ['super_admin', 'ops_supervisor', 'finance'],
  requests: ['super_admin', 'ops_supervisor'],
  dispatch: ['super_admin', 'ops_supervisor'],
  visitors: ['super_admin', 'ops_supervisor', 'corporate_admin'],
  executives: ['super_admin', 'ops_supervisor'],
  partners: ['super_admin', 'compliance', 'finance'],
  payments: ['super_admin', 'finance'],
  reports: ALL,
  audit: ['super_admin', 'compliance', 'finance'],
  settings: ['super_admin', 'compliance'],
}

const NAV: { area: AdminArea; label: string; icon: typeof Gauge; to: string }[] = [
  { area: 'overview', label: 'Overview', icon: LayoutDashboard, to: '/admin' },
  { area: 'members', label: 'Members', icon: Users, to: '/admin/members' },
  { area: 'corporates', label: 'Corporate Accounts', icon: Building2, to: '/admin/corporates' },
  { area: 'plans', label: 'Membership Plans', icon: Crown, to: '/admin/plans' },
  { area: 'benefits', label: 'Benefits', icon: Gem, to: '/admin/plans?tab=benefits' },
  { area: 'services', label: 'Services', icon: Sparkles, to: '/admin/services' },
  { area: 'requests', label: 'Requests', icon: ClipboardList, to: '/admin/requests' },
  { area: 'dispatch', label: 'Dispatch', icon: Truck, to: '/admin/dispatch' },
  { area: 'visitors', label: 'Corporate Visitors', icon: Briefcase, to: '/admin/visitors' },
  { area: 'executives', label: 'Executives', icon: UsersRound, to: '/admin/executives' },
  { area: 'partners', label: 'Partners', icon: Handshake, to: '/admin/partners' },
  { area: 'payments', label: 'Payments', icon: CreditCard, to: '/admin/payments' },
  { area: 'reports', label: 'Reports', icon: BarChart3, to: '/admin/reports' },
  { area: 'audit', label: 'Audit Logs', icon: ScrollText, to: '/admin/audit' },
  { area: 'settings', label: 'Settings', icon: Settings, to: '/admin/settings' },
]

export const useStaff = () => {
  const { state } = useApp()
  const role = state.session.staffRole ?? 'super_admin'
  return { role, can: (a: AdminArea) => ACCESS[a].includes(role) }
}

export function Guard({ area, children }: { area: AdminArea; children: ReactNode }) {
  const { can } = useStaff()
  return can(area) ? <>{children}</> : <AccessDenied what="this module for your role" />
}

export function AdminLayout() {
  const { state, actions } = useApp()
  const { toast } = useUI()
  const nav = useNavigate()
  const [collapsed, setCollapsed] = useState(false)
  const [mobile, setMobile] = useState(false)
  if (state.session.portal !== 'admin') return <Navigate to="/login" replace />
  const role = state.session.staffRole!
  const items = NAV.filter(n => ACCESS[n.area].includes(role))
  const navList = (
    <ul className="space-y-0.5">
      {items.map(i => (
        <li key={i.label}>
          <NavLink to={i.to} end={i.to === '/admin'} onClick={() => setMobile(false)} title={collapsed ? i.label : undefined}
            className={({ isActive }) => cx('flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] transition-colors', isActive && !(i.area === 'benefits' && !location.search.includes('benefits')) ? 'bg-raised text-gold' : 'text-mute hover:bg-raised hover:text-ivory')}>
            <i.icon className="size-[18px] shrink-0" aria-hidden />{!collapsed && i.label}
          </NavLink>
        </li>
      ))}
    </ul>
  )
  return (
    <div className="flex min-h-dvh">
      <aside className={cx('sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-bg2 p-3 transition-all lg:flex', collapsed ? 'w-[68px]' : 'w-60')} aria-label="Admin navigation">
        <div className="mb-5 flex items-center justify-between px-1 pt-1">{!collapsed && <Logo compact />}
          <button aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setCollapsed(!collapsed)} className="grid size-8 place-items-center rounded-lg text-mute hover:bg-raised">{collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}</button>
        </div>
        <nav className="flex-1 overflow-y-auto">{navList}</nav>
      </aside>
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-line bg-bg/90 px-4 backdrop-blur sm:px-6">
          <button className="grid size-9 place-items-center rounded-lg text-mute hover:bg-raised lg:hidden" aria-label="Open navigation" onClick={() => setMobile(true)}><Menu className="size-5" /></button>
          <span className="hidden text-sm text-mute md:inline">Operations & administration · <span className="text-ivory">{ROLE_LABEL[role]}</span></span>
          <SimLabel className="hidden sm:inline-flex">Demo data</SimLabel>
          <span className="ml-auto" />
          <select aria-label="Switch staff role (demo)" value={role} onChange={e => { actions.demoLogin('staff', 'admin', e.target.value as StaffRole); toast({ tone: 'info', title: `Now viewing as ${ROLE_LABEL[e.target.value]}` }); nav('/admin') }}
            className="h-9 max-w-[52vw] rounded-lg border border-line2 bg-surface px-2 text-[13px] sm:max-w-none">
            {Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <ThemeToggle />
          <button aria-label="Log out" className="grid size-9 place-items-center rounded-full text-mute hover:bg-raised" onClick={() => { actions.logout(); nav('/login') }}><LogOut className="size-5" /></button>
        </header>
        {state.ops.settings.maintenanceBanner && <div className="border-b border-line bg-tint-warn px-6 py-2 text-[13px] text-warn">Maintenance banner is ON — members see a scheduled-maintenance notice.</div>}
        <main className="mx-auto max-w-[1400px] px-4 py-6 sm:px-6"><Outlet /></main>
      </div>
      {mobile && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <div className="absolute inset-0 bg-scrim" onClick={() => setMobile(false)} />
          <div className="absolute inset-y-0 left-0 w-72 overflow-y-auto border-r border-line bg-bg2 p-4">
            <div className="mb-4 flex items-center justify-between"><Logo compact /><button aria-label="Close" onClick={() => setMobile(false)} className="rounded p-1 text-mute"><X className="size-5" /></button></div>
            {navList}
          </div>
        </div>
      )}
    </div>
  )
}

export function AdminHeader({ title, sub, actions }: { title: string; sub?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div><h1 className="serif text-3xl">{title}</h1>{sub && <p className="mt-1 text-sm text-mute">{sub}</p>}</div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

export function Kpi({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: string; tone?: 'warn' | 'bad' | 'gold' }) {
  return (
    <Card className="p-4">
      <p className="text-[12.5px] text-mute">{label}</p>
      <p className={cx('serif mt-1 text-3xl tabular-nums', tone === 'warn' ? 'text-warn' : tone === 'bad' ? 'text-bad' : tone === 'gold' ? 'text-gold' : 'text-ivory')}>{value}</p>
      {sub && <p className="text-[12px] text-dim">{sub}</p>}
    </Card>
  )
}

// Responsive table: real <table> on desktop, stacked cards on mobile.
export function DataTable<T>({ rows, cols, empty = 'No records match.', rowKey, onRow }: { rows: T[]; cols: { h: string; c: (r: T) => ReactNode; cls?: string }[]; empty?: string; rowKey: (r: T) => string; onRow?: (r: T) => void }) {
  if (!rows.length) return <p className="rounded-xl border border-dashed border-line px-4 py-8 text-center text-sm text-dim">{empty}</p>
  return (
    <Card className="overflow-hidden">
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-sm">
          <thead className="border-b border-line bg-bg2 text-left text-[12px] uppercase tracking-wider text-dim"><tr>{cols.map(c => <th key={c.h} className={cx('px-4 py-3 font-medium', c.cls)}>{c.h}</th>)}</tr></thead>
          <tbody className="divide-y divide-line">
            {rows.map(r => <tr key={rowKey(r)} onClick={onRow ? () => onRow(r) : undefined} className={cx(onRow && 'cursor-pointer hover:bg-raised/50')}>{cols.map(c => <td key={c.h} className={cx('px-4 py-3 align-top', c.cls)}>{c.c(r)}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
      <ul className="divide-y divide-line md:hidden">
        {rows.map(r => (
          <li key={rowKey(r)} onClick={onRow ? () => onRow(r) : undefined} className={cx('space-y-1 p-4', onRow && 'cursor-pointer')}>
            {cols.map(c => <div key={c.h} className="flex justify-between gap-3 text-sm"><span className="text-dim">{c.h}</span><span className="text-right">{c.c(r)}</span></div>)}
          </li>
        ))}
      </ul>
    </Card>
  )
}

export function Bar({ label, value, max, suffix = '' }: { label: string; value: number; max: number; suffix?: string }) {
  return (
    <div>
      <div className="mb-1 flex justify-between text-[13px]"><span className="text-mute">{label}</span><span className="tabular-nums text-ivory">{value.toLocaleString('en-IN')}{suffix}</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-raised"><div className="h-full rounded-full bg-gold" style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} /></div>
    </div>
  )
}

// Every export records requester, purpose, scope and expiry (PRD S27).
export function ExportButton({ scope, filename, rows }: { scope: string; filename: string; rows: (string | number)[][] }) {
  const { actions } = useApp()
  const { toast } = useUI()
  const [open, setOpen] = useState(false)
  const [purpose, setPurpose] = useState('')
  const [err, setErr] = useState<string>()
  return (
    <>
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>Export CSV</Button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Export ${scope}`} size="sm"
        footer={<><Button variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button onClick={() => {
          const r = actions.logExport(scope, purpose)
          if (!r.ok) return setErr(r.error)
          downloadFile(filename, rows.map(row => row.map(x => `"${String(x).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv')
          toast({ tone: 'ok', title: 'Export recorded in audit log' }); setOpen(false); setPurpose('')
        }}>Export</Button></>}>
        <p className="mb-3 text-sm text-mute">Exports are logged with your name, purpose, scope and a 7-day expiry. Personal data is redacted for your role where required.</p>
        <label htmlFor="xp" className="mb-1 block text-[13px] text-mute">Purpose</label>
        <Textarea id="xp" value={purpose} onChange={e => setPurpose(e.target.value)} invalid={!!err} className="min-h-16" />
        {err && <p className="mt-1 text-[12.5px] text-bad">{err}</p>}
      </Modal>
    </>
  )
}
