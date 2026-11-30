// Personal Executive portal (PRD S14): shell, login and shared pieces. Screens live in PEDashboard / PEBookings / PEOther.
import { useEffect, useState, type FormEvent } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  Bell, CalendarClock, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, CreditCard, Eye, EyeOff, History, Home, KeyRound,
  LifeBuoy, ListChecks, LogOut, MapPin, Menu, Phone, RotateCcw, UserRound, Users, X,
} from 'lucide-react'
import { Logo, Popover, ThemeToggle } from '../../components/Layout'
import { Avatar, Badge, Button, Card, ConfirmDialog, Field, Input, Modal, Select, SimLabel, Textarea, useUI } from '../../components/ui'
import { cx, fmtTime, parseDate, toISODate } from '../../lib/format'
import { DEMO_CREDENTIALS, PAY_META, STATUS_META, type Booking, type PayStatus, type PEState, type BookingStatus } from './peData'
import { PEStoreProvider, usePE } from './peStore'

// ---------- helpers shared by PE screens ----------
export const today = () => toISODate(new Date())
export const tel = (phone: string) => 'tel:' + phone.replace(/[^\d+]/g, '')
export const byTime = (a: Booking, b: Booking) => (a.date + a.start).localeCompare(b.date + b.start)

export function who(state: PEState, b: Booking) {
  const member = state.members.find(m => m.id === b.memberId)!
  const p = member.people.find(x => x.id === b.beneficiaryId)
  const ben = p
    ? { name: p.name, relationship: `${p.relationship} · ${p.kind === 'delegate' ? 'Authorized delegate' : 'Family member'}`, phone: p.phone, notes: p.notes, scope: p.scope }
    : { name: member.name, relationship: 'Self (member)', phone: member.phone, notes: undefined, scope: undefined }
  return { member, ben }
}

export function nextActionLabel(b: Booking) {
  const call = b.mode === 'call'
  const map: Partial<Record<BookingStatus, string>> = {
    assigned: call ? 'Start consultation' : 'Start journey', on_the_way: 'I have reached', reached: 'Verify OTP', otp_verified: 'Start service',
    in_progress: call ? 'Complete consultation' : 'Complete service', on_hold: 'Resume service', awaiting_confirmation: 'View confirmation',
  }
  return map[b.status]
}

export const StatusPill = ({ s, className }: { s: BookingStatus; className?: string }) => <Badge tone={STATUS_META[s].tone} className={className}>{STATUS_META[s].label}</Badge>
export const PayPill = ({ s }: { s: PayStatus }) => <Badge tone={PAY_META[s].tone}>{PAY_META[s].label}</Badge>

export function DateChip({ date }: { date: string }) {
  const d = parseDate(date)
  return (
    <div className="grid w-14 shrink-0 place-items-center self-start rounded-lg border border-line bg-raised py-2 text-center">
      <span className="serif text-xl leading-none">{d.getDate()}</span>
      <span className="mt-1 text-[10.5px] uppercase tracking-wider text-mute">{date === today() ? 'Today' : d.toLocaleDateString('en-IN', { month: 'short' })}</span>
    </div>
  )
}

export function BookingRow({ b, showPay }: { b: Booking; showPay?: boolean }) {
  const { state } = usePE()
  const { member, ben } = who(state, b)
  return (
    <Link to={`/pe/bookings/${b.id}`} className="group flex gap-4 rounded-xl border border-line bg-bg2 p-4 transition-colors hover:border-line2">
      <DateChip date={b.date} />
      <div className="min-w-0 flex-1 text-[13px]">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-[15px] font-medium text-ivory">{b.serviceName}</p>
          <StatusPill s={b.status} />
          {showPay && <PayPill s={b.payment.status} />}
        </div>
        <p className="mt-0.5 text-mute">{b.id} · {b.serviceType} · {member.name}{ben.name !== member.name && <> · for {ben.name}</>}</p>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-mute">
          <span className="flex items-center gap-1.5"><CalendarClock className="size-3.5" aria-hidden />{fmtTime(b.start)} – {fmtTime(b.end)}</span>
          <span className="flex min-w-0 items-center gap-1.5"><MapPin className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{b.location}</span></span>
        </p>
      </div>
      <ChevronRight className="size-5 self-center text-dim transition-transform group-hover:translate-x-0.5" aria-hidden />
    </Link>
  )
}

/** Chip filter row used by bookings, payments, history and notifications. */
export function Chips<T extends string>({ value, onChange, options, label }: { value: T; onChange: (v: T) => void; options: { value: T; label: string; count?: number }[]; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {options.map(o => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} onClick={() => onChange(o.value)}
          className={cx('shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] transition-colors', value === o.value ? 'border-gold bg-gold/10 text-gold-soft' : 'border-line2 text-mute hover:text-ivory')}>
          {o.label}{o.count !== undefined && <span className="ml-1.5 text-[11.5px] opacity-75">{o.count}</span>}
        </button>
      ))}
    </div>
  )
}

export const ISSUE_CATEGORIES = ['Booking issue', 'Reschedule request', 'Cancellation request', 'Member unavailable', 'Address / access problem', 'Payment query', 'App problem', 'Safety concern', 'Other']

export function IssueModal({ open, onClose, bookingId }: { open: boolean; onClose: () => void; bookingId?: string }) {
  const { state, actions } = usePE()
  const { toast } = useUI()
  const [form, setForm] = useState({ category: '', bookingId: bookingId ?? '', description: '' })
  const [err, setErr] = useState<string>()
  useEffect(() => { if (open) { setForm({ category: bookingId ? 'Booking issue' : '', bookingId: bookingId ?? '', description: '' }); setErr(undefined) } }, [open, bookingId])
  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const r = actions.raiseIssue({ category: form.category, bookingId: form.bookingId || undefined, description: form.description })
    if (!r.ok) return setErr(r.error)
    toast({ tone: 'ok', title: 'Issue submitted to your supervisor', body: 'You’ll find it under Help & Support → My issues.' })
    onClose()
  }
  return (
    <Modal open={open} onClose={onClose} title="Raise an issue" description="Goes to your city supervisor. Reschedules and cancellations are decided by Admin, not in this app."
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={() => submit()}>Submit issue</Button></>}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Category" required htmlFor="iss-cat">
          <Select id="iss-cat" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
            <option value="">Choose a category</option>
            {ISSUE_CATEGORIES.map(c => <option key={c}>{c}</option>)}
          </Select>
        </Field>
        <Field label="Related booking" hint="Optional" htmlFor="iss-bk">
          <Select id="iss-bk" value={form.bookingId} onChange={e => setForm({ ...form, bookingId: e.target.value })}>
            <option value="">Not about a specific booking</option>
            {[...state.bookings].sort(byTime).map(b => <option key={b.id} value={b.id}>{b.id} · {b.serviceName}</option>)}
          </Select>
        </Field>
        <Field label="Description" required error={err} htmlFor="iss-desc">
          <Textarea id="iss-desc" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="What happened and what do you need?" invalid={!!err} />
        </Field>
      </form>
    </Modal>
  )
}

// ---------- shell ----------
const PRIMARY = [
  { to: '/pe', label: 'Dashboard', short: 'Home', icon: Home, end: true },
  { to: '/pe/schedule', label: 'Today’s Schedule', short: 'Today', icon: CalendarDays },
  { to: '/pe/bookings', label: 'My Bookings', short: 'Bookings', icon: ClipboardList },
  { to: '/pe/members', label: 'My Members', short: 'Members', icon: Users },
]
const MORE = [
  { to: '/pe/pending', label: 'Pending Actions', icon: ListChecks, desc: 'Everything waiting on you' },
  { to: '/pe/history', label: 'Service History', icon: History, desc: 'Completed and cancelled services' },
  { to: '/pe/payments', label: 'Payments', icon: CreditCard, desc: 'Payment status of your bookings' },
  { to: '/pe/notifications', label: 'Notifications', icon: Bell, desc: 'Assignments, changes and reminders' },
  { to: '/pe/profile', label: 'My Profile', icon: UserRound, desc: 'Your details and photo' },
  { to: '/pe/help', label: 'Help & Support', icon: LifeBuoy, desc: 'FAQs, contacts and issues' },
]

export function PERoot() {
  return <PEStoreProvider><Outlet /></PEStoreProvider>
}

/** The native app (vite --mode pe) gets an app shell; the website keeps its header/footer layout. Same screens either way. */
export function PELayout() {
  return import.meta.env.MODE === 'pe' ? <PEAppShell /> : <PEWebLayout />
}

function screenTitle(path: string) {
  if (path.endsWith('/otp')) return 'Verify OTP'
  if (path.startsWith('/pe/bookings/')) return path.split('/')[3]
  if (path.startsWith('/pe/members/')) return 'Member details'
  return [...PRIMARY, ...MORE].find(i => i.to === path)?.label ?? 'EZIT ELITE'
}

function PEAppShell() {
  const { state, actions } = usePE()
  const { toast } = useUI()
  const nav = useNavigate()
  const loc = useLocation()
  const [sheet, setSheet] = useState(false)
  const [logoutOpen, setLogoutOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  useEffect(() => { setSheet(false) }, [loc.pathname])
  useEffect(() => { // Android back / Escape closes the sheet
    if (!sheet) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setSheet(false) }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [sheet])
  if (!state.session.loggedIn) return <Navigate to="/pe/login" replace />
  const unread = state.notifications.filter(n => !n.read).length
  const moreActive = MORE.some(i => loc.pathname.startsWith(i.to))
  const isTab = PRIMARY.some(i => i.to === loc.pathname)
  const back = () => ((window.history.state as { idx?: number } | null)?.idx ? nav(-1) : nav(loc.pathname.replace(/\/[^/]+$/, '') || '/pe'))
  const p = state.profile

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="sticky top-0 z-40 border-b border-line bg-bg/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <div className="flex h-14 items-center gap-1 px-2">
          {isTab ? null : <button type="button" onClick={back} aria-label="Back" className="grid size-10 place-items-center rounded-full text-ivory"><ChevronLeft className="size-6" /></button>}
          {loc.pathname === '/pe' ? <span className="px-2"><Logo compact /></span> : <p className={cx('min-w-0 flex-1 truncate text-[17px] font-medium', isTab && 'px-2')}>{screenTitle(loc.pathname)}</p>}
          <span className="ml-auto" />
          <Link to="/pe/notifications" aria-label={`Notifications, ${unread} unread`} className="relative grid size-10 place-items-center rounded-full text-mute">
            <Bell className="size-[22px]" aria-hidden />
            {unread > 0 && <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-semibold text-on-gold">{unread}</span>}
          </Link>
          <Link to="/pe/profile" aria-label="My profile" className="grid size-10 place-items-center"><Avatar name={p.name} src={p.photo} size={30} /></Link>
        </div>
      </header>

      <main id="main" key={loc.pathname} className="flex-1 px-4 pb-[calc(6rem+env(safe-area-inset-bottom))] pt-5 animate-fade-up"><Outlet /></main>

      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md">
        <ul className="grid grid-cols-5">
          {PRIMARY.map(i => (
            <li key={i.to}><NavLink to={i.to} end={i.end} className={({ isActive }) => cx('flex flex-col items-center gap-1 pb-2 pt-2.5 text-[11px]', isActive ? 'text-gold' : 'text-mute')}><i.icon className="size-[22px]" aria-hidden />{i.short}</NavLink></li>
          ))}
          <li><button onClick={() => setSheet(true)} aria-expanded={sheet} className={cx('relative flex w-full flex-col items-center gap-1 pb-2 pt-2.5 text-[11px]', moreActive || sheet ? 'text-gold' : 'text-mute')}>
            <Menu className="size-[22px]" aria-hidden />More{unread > 0 && <span className="absolute right-[30%] top-2 size-2 rounded-full bg-gold" aria-hidden />}
          </button></li>
        </ul>
      </nav>

      {sheet && (
        <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-label="More">
          <div className="absolute inset-0 bg-scrim" onClick={() => setSheet(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-3xl border-t border-line bg-surface px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] pt-2 animate-fade-up">
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line2" aria-hidden />
            <div className="mb-2 flex items-center gap-3 px-1">
              <Link to="/pe/profile" className="flex min-w-0 flex-1 items-center gap-3"><Avatar name={p.name} src={p.photo} size={44} /><span className="min-w-0"><span className="block truncate font-medium">{p.name}</span><span className="block text-[12.5px] text-dim">{p.peId} · {p.city}</span></span></Link>
              <ThemeToggle />
              <button onClick={() => setSheet(false)} aria-label="Close" className="grid size-10 place-items-center rounded-full text-mute"><X className="size-5" /></button>
            </div>
            <ul className="border-t border-line pt-1">
              {MORE.map(i => (
                <li key={i.to}><NavLink to={i.to} className={({ isActive }) => cx('flex items-center gap-3 rounded-xl px-2 py-3', isActive && 'bg-raised')}>
                  <i.icon className="size-5 text-gold" aria-hidden />
                  <span className="flex-1"><span className="block text-[15px]">{i.label}</span><span className="block text-[12.5px] text-dim">{i.desc}</span></span>
                  {i.to === '/pe/notifications' && unread > 0 ? <Badge tone="gold" dot={false}>{unread}</Badge> : <ChevronRight className="size-4 text-dim" aria-hidden />}
                </NavLink></li>
              ))}
              <li className="mt-1 border-t border-line pt-1"><button onClick={() => { setSheet(false); setResetOpen(true) }} className="flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left"><RotateCcw className="size-5 text-gold" aria-hidden /><span className="text-[15px]">Reset demo data</span></button></li>
              <li><button onClick={() => { setSheet(false); setLogoutOpen(true) }} className="flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left text-bad"><LogOut className="size-5" aria-hidden /><span className="text-[15px]">Log out</span></button></li>
            </ul>
            <p className="mt-3 flex items-center gap-2 px-2 text-[11.5px] text-dim"><SimLabel>Prototype</SimLabel> Fictional data stored on this device.</p>
          </div>
        </div>
      )}

      <ConfirmDialog open={logoutOpen} onClose={() => setLogoutOpen(false)} title="Log out?" confirmLabel="Log out"
        onConfirm={() => { actions.logout(); setLogoutOpen(false); nav('/pe/login') }}>
        Your in-progress bookings stay as they are. You’ll need your PE ID and password to sign in again.
      </ConfirmDialog>
      <ConfirmDialog open={resetOpen} onClose={() => setResetOpen(false)} tone="danger" confirmLabel="Reset demo data" title="Reset all PE demo data?"
        onConfirm={() => { actions.reset(); setResetOpen(false); toast({ tone: 'ok', title: 'Demo data reset' }); nav('/pe') }}>
        Restores the original members, bookings, notifications and profile. Status changes made on this device will be lost.
      </ConfirmDialog>
    </div>
  )
}

function PEWebLayout() {
  const { state, actions } = usePE()
  const { toast } = useUI()
  const nav = useNavigate()
  const loc = useLocation()
  const [moreOpen, setMoreOpen] = useState(false)
  const [meOpen, setMeOpen] = useState(false)
  const [sheet, setSheet] = useState(false)
  const [logoutOpen, setLogoutOpen] = useState(false)
  const [resetOpen, setResetOpen] = useState(false)
  useEffect(() => { setMoreOpen(false); setMeOpen(false); setSheet(false) }, [loc.pathname])
  if (!state.session.loggedIn) return <Navigate to="/pe/login" replace />
  const unread = state.notifications.filter(n => !n.read).length
  const moreActive = MORE.some(i => loc.pathname.startsWith(i.to))
  const p = state.profile

  return (
    <div className="min-h-dvh">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:rounded-lg focus:bg-gold focus:px-3 focus:py-2 focus:text-on-gold">Skip to content</a>
      <header className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1320px] items-center gap-6 px-4 sm:px-6">
          <Link to="/pe" aria-label="PE dashboard" className="flex items-center gap-3"><Logo compact /><span className="hidden lg:block"><SimLabel>PE Portal</SimLabel></span></Link>
          <nav aria-label="Primary" className="hidden flex-1 items-center gap-1 md:flex">
            {PRIMARY.map(i => (
              <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => cx('relative rounded-full px-3 py-2 text-[14px] transition-colors', isActive ? 'text-ivory' : 'text-mute hover:text-ivory')}>
                {({ isActive }) => <>{i.label}{isActive && <span className="absolute inset-x-3 -bottom-[13px] h-px bg-gold" aria-hidden />}</>}
              </NavLink>
            ))}
            <Popover label="More" open={moreOpen} setOpen={setMoreOpen} align="left" className="w-[520px]"
              button={<span className={cx('relative flex items-center gap-1 px-1.5 text-[14px]', moreActive && 'text-ivory')}>More <ChevronDown className="size-3.5" aria-hidden />{moreActive && <span className="absolute inset-x-1.5 -bottom-[15px] h-px bg-gold" aria-hidden />}</span>}>
              <ul className="grid grid-cols-2 gap-0.5">
                {MORE.map(i => (
                  <li key={i.to}><NavLink to={i.to} className={({ isActive }) => cx('flex items-start gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-raised', isActive && 'bg-raised')}>
                    <i.icon className="mt-0.5 size-4 text-gold" aria-hidden />
                    <span><span className="block text-sm text-ivory">{i.label}</span><span className="block text-[12px] text-dim">{i.desc}</span></span>
                  </NavLink></li>
                ))}
              </ul>
            </Popover>
          </nav>
          <div className="ml-auto flex items-center gap-1 md:ml-0">
            <ThemeToggle />
            <Link to="/pe/notifications" aria-label={`Notifications, ${unread} unread`} className="relative grid size-9 place-items-center rounded-full text-mute hover:bg-raised hover:text-ivory">
              <Bell className="size-5" aria-hidden />
              {unread > 0 && <span className="absolute right-0.5 top-0.5 grid min-w-4 place-items-center rounded-full bg-gold px-1 text-[10px] font-semibold text-on-gold">{unread}</span>}
            </Link>
            <Popover label="Account menu" open={meOpen} setOpen={setMeOpen} className="w-72"
              button={<><Avatar name={p.name} src={p.photo} size={32} /><span className="hidden text-[14.5px] font-medium text-ivory lg:inline">{p.name}</span><ChevronDown className="hidden size-3.5 lg:block" aria-hidden /></>}>
              <div className="border-b border-line px-3 pb-3 pt-1">
                <p className="text-sm text-ivory">{p.name}</p>
                <p className="text-[12.5px] text-dim">{p.peId} · {p.role} · {p.city}</p>
              </div>
              <Link to="/pe/profile" className="mt-1 flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm hover:bg-raised"><UserRound className="size-4 text-gold" aria-hidden />My Profile</Link>
              <button onClick={() => { setMeOpen(false); setResetOpen(true) }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm hover:bg-raised"><RotateCcw className="size-4 text-gold" aria-hidden />Reset demo data</button>
              <button onClick={() => { setMeOpen(false); setLogoutOpen(true) }} className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm hover:bg-raised"><LogOut className="size-4 text-gold" aria-hidden />Log out</button>
            </Popover>
          </div>
        </div>
      </header>

      <main id="main" className="mx-auto max-w-[1320px] px-4 pb-28 pt-8 sm:px-6 md:pb-16"><Outlet /></main>

      <footer className="hidden border-t border-line md:block">
        <div className="mx-auto flex max-w-[1320px] flex-wrap items-center gap-x-6 gap-y-2 px-6 py-6 text-[12.5px] text-dim">
          <span className="serif text-mute">Ask once. Your executive takes it from there.</span>
          <span className="flex items-center gap-2"><SimLabel>Prototype</SimLabel> Fictional data stored in this browser; Admin and member actions are simulated.</span>
          <span className="ml-auto flex gap-4"><Link to="/pe/help" className="hover:text-ivory">Help & Support</Link></span>
        </div>
      </footer>

      <nav aria-label="Primary" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-bg/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden">
        <ul className="grid grid-cols-5">
          {PRIMARY.map(i => (
            <li key={i.to}><NavLink to={i.to} end={i.end} className={({ isActive }) => cx('flex flex-col items-center gap-1 py-2.5 text-[10.5px]', isActive ? 'text-gold' : 'text-mute')}><i.icon className="size-5" aria-hidden />{i.short}</NavLink></li>
          ))}
          <li><button onClick={() => setSheet(true)} aria-expanded={sheet} className={cx('relative flex w-full flex-col items-center gap-1 py-2.5 text-[10.5px]', moreActive ? 'text-gold' : 'text-mute')}>
            <Menu className="size-5" aria-hidden />More{unread > 0 && <span className="absolute right-[30%] top-1.5 size-2 rounded-full bg-gold" aria-hidden />}
          </button></li>
        </ul>
      </nav>
      {sheet && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="More">
          <div className="absolute inset-0 bg-scrim" onClick={() => setSheet(false)} />
          <div className="absolute inset-x-0 bottom-0 max-h-[80vh] overflow-y-auto rounded-t-2xl border-t border-line bg-surface p-4 pb-8 animate-fade-up">
            <div className="mb-2 flex items-center justify-between px-1">
              <p className="serif text-lg">More</p>
              <button onClick={() => setSheet(false)} aria-label="Close" className="rounded-full p-1.5 text-mute hover:bg-raised"><X className="size-5" /></button>
            </div>
            <ul>
              {MORE.map(i => (
                <li key={i.to}><NavLink to={i.to} className={({ isActive }) => cx('flex items-center gap-3 rounded-xl px-2 py-3 hover:bg-raised', isActive && 'bg-raised')}>
                  <i.icon className="size-5 text-gold" aria-hidden />
                  <span className="flex-1"><span className="block text-[15px]">{i.label}</span><span className="block text-[12.5px] text-dim">{i.desc}</span></span>
                  {i.to === '/pe/notifications' && unread > 0 && <Badge tone="gold" dot={false}>{unread}</Badge>}
                </NavLink></li>
              ))}
              <li><button onClick={() => { setSheet(false); setLogoutOpen(true) }} className="flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left hover:bg-raised"><LogOut className="size-5 text-gold" aria-hidden /><span className="text-[15px]">Log out</span></button></li>
            </ul>
          </div>
        </div>
      )}

      <ConfirmDialog open={logoutOpen} onClose={() => setLogoutOpen(false)} title="Log out?" confirmLabel="Log out"
        onConfirm={() => { actions.logout(); setLogoutOpen(false); nav('/pe/login') }}>
        Your in-progress bookings stay as they are. You’ll need your PE ID and password to sign in again.
      </ConfirmDialog>
      <ConfirmDialog open={resetOpen} onClose={() => setResetOpen(false)} tone="danger" confirmLabel="Reset demo data" title="Reset all PE demo data?"
        onConfirm={() => { actions.reset(); setResetOpen(false); toast({ tone: 'ok', title: 'Demo data reset' }); nav('/pe') }}>
        Restores the original members, bookings, notifications and profile. Status changes made in this browser will be lost.
      </ConfirmDialog>
    </div>
  )
}

export function PELogin() {
  const { state, actions } = usePE()
  const nav = useNavigate()
  const [form, setForm] = useState({ peId: '', password: '' })
  const [show, setShow] = useState(false)
  const [errs, setErrs] = useState<{ peId?: string; password?: string; form?: string }>({})
  const [busy, setBusy] = useState(false)
  if (state.session.loggedIn) return <Navigate to="/pe" replace />
  const signIn = (peId: string, password: string) => {
    const e = { peId: peId.trim() ? undefined : 'Enter your PE ID', password: password ? undefined : 'Enter your password' }
    setErrs(e)
    if (e.peId || e.password) return
    setBusy(true)
    setTimeout(() => { // brief simulated network wait
      setBusy(false)
      const r = actions.login(peId, password)
      if (!r.ok) return setErrs({ form: r.error })
      nav('/pe')
    }, 450)
  }
  return (
    <div className="ambient grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-md animate-fade-up">
        <div className="mb-8 flex items-center justify-between"><Logo /><ThemeToggle /></div>
        <Card className="p-6 sm:p-8">
          <p className="eyebrow mb-2">Personal Executive Portal</p>
          <h1 className="serif text-3xl">Sign in</h1>
          <p className="mt-1 text-sm text-mute">Your assigned members, bookings and visits in one place.</p>
          <form className="mt-6 space-y-4" onSubmit={e => { e.preventDefault(); signIn(form.peId, form.password) }} noValidate>
            {errs.form && <p role="alert" className="rounded-xl border border-bad/40 bg-tint-bad px-3.5 py-2.5 text-sm text-bad">{errs.form}</p>}
            <Field label="PE ID" error={errs.peId} htmlFor="peid"><Input id="peid" autoComplete="username" value={form.peId} onChange={e => setForm({ ...form, peId: e.target.value })} placeholder="e.g. PE1001" invalid={!!errs.peId} /></Field>
            <Field label="Password" error={errs.password} htmlFor="pepw">
              <div className="relative">
                <Input id="pepw" type={show ? 'text' : 'password'} autoComplete="current-password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} invalid={!!errs.password} className="pr-11" />
                <button type="button" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-full text-mute hover:text-ivory">{show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}</button>
              </div>
            </Field>
            <Button type="submit" className="w-full" loading={busy} icon={!busy && <KeyRound className="size-4" />}>Sign in</Button>
          </form>
          <div className="mt-6 rounded-xl border border-dashed border-sage/50 bg-sage/5 p-4 text-[13px] text-sage-soft">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1"><SimLabel>Demo</SimLabel> PE ID <code className="text-ivory">{DEMO_CREDENTIALS.peId}</code> · Password <code className="text-ivory">{DEMO_CREDENTIALS.password}</code></p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={() => { setForm({ ...DEMO_CREDENTIALS }); setErrs({}) }}>Fill demo credentials</Button>
              <Button size="sm" onClick={() => signIn(DEMO_CREDENTIALS.peId, DEMO_CREDENTIALS.password)}>Demo login</Button>
            </div>
          </div>
        </Card>
        <p className="mt-5 text-center text-[13px] text-dim">{import.meta.env.MODE !== 'pe' && <>Member or staff? <Link to="/login" className="link">Go to the main sign-in</Link> · </>}Need help? <a href={tel('+91 40 4000 1234')} className="link"><Phone className="mr-1 inline size-3.5" />Ops desk</a></p>
      </div>
    </div>
  )
}
