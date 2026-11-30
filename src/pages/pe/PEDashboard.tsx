import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, ArrowRight, BadgeCheck, CalendarClock, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Clock, Hourglass,
  KeyRound, ListChecks, MapPin, Navigation, Phone, PlayCircle, UserCheck, Users, Wallet,
} from 'lucide-react'
import { ArrowLink, Badge, Button, Card, EmptyState, Input, PageHeader, SectionHeading } from '../../components/ui'
import { addDays, cx, fmtDate, fmtTime, greeting, inr, parseDate, toISODate } from '../../lib/format'
import { ACTIVE, outstanding, type Booking } from './peData'
import { usePE } from './peStore'
import { BookingRow, byTime, Chips, nextActionLabel, StatusPill, today, who } from './PEApp'

const nowHHMM = () => { const d = new Date(); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` }
const isLate = (b: Booking) => b.status === 'assigned' && b.date === today() && b.start < nowHHMM()

// ---------- Pending actions (shared by dashboard and its own page) ----------
type Pending = { b: Booking; kind: 'action' | 'waiting' | 'payment'; icon: typeof Clock; title: string; body: string }
function pendingItems(bookings: Booking[]): Pending[] {
  const t = today(), tomorrow = toISODate(addDays(new Date(), 1))
  const out: Pending[] = []
  for (const b of [...bookings].sort(byTime)) {
    const when = `${b.date === t ? 'Today' : fmtDate(b.date, { weekday: 'short', day: 'numeric', month: 'short' })}, ${fmtTime(b.start)}`
    const recent = b.assignedAt && Date.now() - new Date(b.assignedAt).getTime() < 36 * 3600000
    const item = (kind: Pending['kind'], icon: Pending['icon'], title: string, body = `${b.id} · ${b.serviceName} · ${when}`) => out.push({ b, kind, icon, title, body })
    if (b.status === 'assigned' && b.date === t) item('action', b.mode === 'call' ? Phone : Navigation, isLate(b) ? `Running late — ${nextActionLabel(b)?.toLowerCase()}` : `${nextActionLabel(b)} today`)
    else if (b.status === 'assigned' && b.date === tomorrow) item('action', CalendarClock, 'Upcoming visit tomorrow — review instructions')
    else if (b.status === 'assigned' && recent) item('action', BadgeCheck, 'Newly assigned booking — review details')
    if (b.status === 'on_the_way') item('action', MapPin, 'Mark arrival when you reach')
    if (b.status === 'reached') item('action', KeyRound, 'OTP verification pending')
    if (b.status === 'otp_verified') item('action', PlayCircle, 'OTP verified — start the service')
    if (b.status === 'in_progress') item('action', CheckCircle2, 'Service completion pending')
    if (b.status === 'on_hold') item('action', AlertTriangle, 'Member raised an issue — resolve and resubmit')
    if (b.status === 'awaiting_confirmation') item('waiting', UserCheck, 'Member confirmation pending')
    if (b.status === 'pending_approval') item('waiting', Hourglass, 'Awaiting Admin approval & assignment')
    if (outstanding(b) > 0 && !['cancelled', 'rejected'].includes(b.status)) item('payment', Wallet, `${inr(outstanding(b))} outstanding from member`, `${b.id} · ${b.serviceName} · view only, Finance follows up`)
  }
  const rank = { action: 0, waiting: 1, payment: 2 }
  return out.sort((a, b) => rank[a.kind] - rank[b.kind]) // stable: keeps time order within each kind
}

function PendingList({ items }: { items: Pending[] }) {
  if (!items.length) return <EmptyState icon={<CheckCircle2 className="size-7" />} title="All caught up" body="Nothing is waiting on you right now." />
  return (
    <ul className="space-y-2">
      {items.map((x, i) => (
        <li key={i}><Link to={`/pe/bookings/${x.b.id}`} className={cx('group flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors hover:ring-1 hover:ring-line2', x.kind === 'action' ? 'bg-tint-warn' : x.kind === 'payment' ? 'bg-tint-bad' : 'bg-bg2')}>
          <x.icon className={cx('size-5 shrink-0', x.kind === 'action' ? 'text-warn' : x.kind === 'payment' ? 'text-bad' : 'text-mute')} aria-hidden />
          <span className="min-w-0 flex-1"><span className="block text-ivory">{x.title}</span><span className="block truncate text-[12.5px] text-dim">{x.body}</span></span>
          <ArrowRight className="size-4 shrink-0 text-dim transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link></li>
      ))}
    </ul>
  )
}

function ScheduleItem({ b }: { b: Booking }) {
  const { state } = usePE()
  const nav = useNavigate()
  const { member, ben } = who(state, b)
  const act = nextActionLabel(b)
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-line bg-bg2 p-4 sm:flex-row sm:items-center">
      <div className="w-20 shrink-0"><p className="text-[15px] font-medium">{fmtTime(b.start)}</p><p className="text-[12px] text-dim">to {fmtTime(b.end)}</p></div>
      <Link to={`/pe/bookings/${b.id}`} className="min-w-0 flex-1 text-[13px] hover:opacity-90">
        <p className="flex flex-wrap items-center gap-2 text-[15px] font-medium text-ivory">{b.serviceName}{isLate(b) && <Badge tone="red">Running late</Badge>}</p>
        <p className="text-mute">{member.name}{ben.name !== member.name ? ` · for ${ben.name} (${ben.relationship.split(' · ')[0]})` : ''} · {b.serviceType}</p>
        <p className="flex items-center gap-1.5 text-mute"><MapPin className="size-3.5 shrink-0" aria-hidden /><span className="truncate">{b.location}</span></p>
        <p className="mt-1.5 flex flex-wrap items-center gap-2"><StatusPill s={b.status} /><span className="text-[12px] text-dim">{b.id}</span></p>
      </Link>
      <Button size="sm" variant={act && !['View confirmation'].includes(act) ? 'primary' : 'secondary'} onClick={() => nav(`/pe/bookings/${b.id}${act && b.status !== 'awaiting_confirmation' ? '?do=next' : ''}`)}>
        {act ?? 'View details'}
      </Button>
    </li>
  )
}

export function PEDashboard() {
  const { state } = usePE()
  const t = today()
  const bs = state.bookings
  const todays = bs.filter(b => b.date === t && !['cancelled', 'rejected', 'pending_approval'].includes(b.status)).sort(byTime)
  const upcoming = bs.filter(b => b.status === 'assigned' && b.date > t).sort(byTime)
  const pending = pendingItems(bs)
  const owed = bs.filter(b => !['cancelled', 'rejected'].includes(b.status)).reduce((a, b) => a + outstanding(b), 0)
  const next = todays.find(b => !['completed', 'awaiting_confirmation'].includes(b.status))
  const stats = [
    { to: '/pe/members', icon: Users, label: 'Assigned members', value: state.members.length, sub: `${state.members.reduce((a, m) => a + m.people.length, 0)} family & delegates` },
    { to: '/pe/schedule', icon: CalendarDays, label: 'Today’s bookings', value: todays.length, sub: `${todays.filter(b => b.status === 'completed' || b.status === 'awaiting_confirmation').length} done so far` },
    { to: '/pe/bookings?status=upcoming', icon: CalendarClock, label: 'Upcoming bookings', value: upcoming.length, sub: upcoming[0] ? `Next ${fmtDate(upcoming[0].date, { day: 'numeric', month: 'short' })}` : 'None scheduled' },
    { to: '/pe/bookings?status=pending_approval', icon: Hourglass, label: 'Pending assignments', value: bs.filter(b => b.status === 'pending_approval').length, sub: 'Awaiting Admin approval' },
    { to: '/pe/bookings?status=ongoing', icon: PlayCircle, label: 'Ongoing services', value: bs.filter(b => ACTIVE.includes(b.status)).length, sub: 'On the way to in progress' },
    { to: '/pe/bookings?status=awaiting_confirmation', icon: UserCheck, label: 'Pending confirmations', value: bs.filter(b => b.status === 'awaiting_confirmation').length, sub: 'Waiting on member' },
    { to: '/pe/bookings?status=completed', icon: CheckCircle2, label: 'Completed services', value: bs.filter(b => b.status === 'completed').length, sub: 'Member confirmed' },
    { to: '/pe/payments?status=unpaid', icon: Wallet, label: 'Outstanding payments', value: inr(owed), sub: 'View only · Finance collects', bad: owed > 0 },
  ]

  return (
    <div className="space-y-6">
      <section className="ambient relative -mx-4 overflow-hidden border-y border-line sm:mx-0 sm:rounded-3xl sm:border animate-fade-up">
        <div className="absolute inset-y-0 right-0 hidden w-[55%] md:block">
          <img src="/hero-family.jpg" alt="" className="h-full w-full object-cover object-[50%_30%] [mask-image:linear-gradient(to_right,transparent_0%,black_45%)]" />
        </div>
        <div className="relative max-w-xl px-6 py-8 sm:px-10 sm:py-10">
          <p className="serif text-[17px] text-gold">{greeting()},</p>
          <h1 className="serif text-[2.2rem] italic leading-tight sm:text-5xl">{state.profile.name}</h1>
          <span className="mt-3 block h-px w-10 bg-gold" aria-hidden />
          <p className="mt-3 max-w-md text-[15px] text-mute">
            {todays.length ? <>You have <span className="text-ivory">{todays.length} booking{todays.length > 1 ? 's' : ''}</span> today. {next ? <>Next: <span className="text-ivory">{next.serviceName}</span> at {fmtTime(next.start)}.</> : 'All of today’s services are done.'}</> : 'No bookings today.'}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {next ? <Button to={`/pe/bookings/${next.id}`} icon={<Navigation className="size-4" />}>Open next booking</Button> : <Button to="/pe/schedule" icon={<CalendarDays className="size-4" />}>Today’s schedule</Button>}
            <Button to="/pe/pending" variant="secondary" icon={<ListChecks className="size-4" />}>Pending actions · {pending.filter(p => p.kind === 'action').length}</Button>
          </div>
        </div>
      </section>

      <section aria-label="Summary" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(s => (
          <Link key={s.label} to={s.to} className="group rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-line2 sm:p-5">
            <s.icon className="size-[18px] text-gold" aria-hidden />
            <p className="mt-3 text-[13px] text-mute">{s.label}</p>
            <p className={cx('mt-1 text-[1.7rem] font-medium leading-tight', s.bad ? 'text-bad' : 'text-ivory')}>{s.value}</p>
            <p className="mt-1 flex items-end justify-between gap-2 text-[12px] text-dim"><span className="min-w-0">{s.sub}</span><ChevronRight className="size-4 shrink-0 text-gold-soft transition-transform group-hover:translate-x-0.5" aria-hidden /></p>
          </Link>
        ))}
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card className="p-5">
          <SectionHeading title="Today’s schedule" sub={fmtDate(t, { weekday: 'long', day: 'numeric', month: 'long' })} action={<ArrowLink to="/pe/schedule">Full schedule</ArrowLink>} />
          {todays.length ? <ul className="space-y-2">{todays.map(b => <ScheduleItem key={b.id} b={b} />)}</ul> : <EmptyState title="No bookings today" body="Enjoy the quiet. Upcoming bookings are listed alongside." />}
        </Card>
        <div className="space-y-5">
          <Card className="p-5">
            <SectionHeading title="Pending actions" action={<ArrowLink to="/pe/pending">View all</ArrowLink>} />
            <PendingList items={pending.slice(0, 5)} />
          </Card>
          <Card className="p-5">
            <SectionHeading title="Upcoming bookings" action={<ArrowLink to="/pe/bookings?status=upcoming">All upcoming</ArrowLink>} />
            {upcoming.length ? <ul className="space-y-2">{upcoming.slice(0, 3).map(b => <li key={b.id}><BookingRow b={b} /></li>)}</ul> : <EmptyState title="Nothing upcoming" />}
          </Card>
        </div>
      </section>
    </div>
  )
}

export function PESchedule() {
  const { state } = usePE()
  const [sp, setSp] = useSearchParams()
  const date = sp.get('date') || today()
  const mode = (sp.get('mode') || 'all') as 'all' | 'visit' | 'call'
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); n.set(k, v); setSp(n, { replace: true }) }
  const shift = (n: number) => set('date', toISODate(addDays(parseDate(date), n)))
  const day = state.bookings.filter(b => b.date === date && !['pending_approval', 'rejected'].includes(b.status))
  const list = day.filter(b => mode === 'all' || b.mode === mode).sort(byTime)
  const done = day.filter(b => b.status === 'completed' || b.status === 'awaiting_confirmation').length
  return (
    <div>
      <PageHeader eyebrow="Schedule" title={date === today() ? 'Today’s schedule' : fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}
        subtitle={`${day.length} booking${day.length === 1 ? '' : 's'} · ${done} completed or awaiting confirmation`} />
      <div className="mb-5 flex flex-wrap items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => shift(-1)} icon={<ChevronLeft className="size-4" />} aria-label="Previous day">Prev</Button>
        <Input type="date" aria-label="Choose date" value={date} onChange={e => e.target.value && set('date', e.target.value)} className="h-8 w-44 rounded-full text-[13px]" />
        <Button variant="secondary" size="sm" onClick={() => shift(1)} iconRight={<ChevronRight className="size-4" />} aria-label="Next day">Next</Button>
        <Button variant={date === today() ? 'quiet' : 'primary'} size="sm" disabled={date === today()} onClick={() => set('date', today())}>Today</Button>
        <div className="w-full sm:ml-auto sm:w-auto">
          <Chips label="Booking type" value={mode} onChange={v => set('mode', v)} options={[{ value: 'all', label: 'All', count: day.length }, { value: 'visit', label: 'Visits', count: day.filter(b => b.mode === 'visit').length }, { value: 'call', label: 'Phone calls', count: day.filter(b => b.mode === 'call').length }]} />
        </div>
      </div>
      {list.length ? <ol className="space-y-2">{list.map(b => <ScheduleItem key={b.id} b={b} />)}</ol>
        : <EmptyState icon={<CalendarDays className="size-7" />} title="No bookings on this day" body="Use the arrows or date picker to check another day." action={date !== today() ? <Button variant="secondary" onClick={() => set('date', today())}>Back to today</Button> : undefined} />}
    </div>
  )
}

export function PEPending() {
  const { state } = usePE()
  const [kind, setKind] = useState<'all' | Pending['kind']>('all')
  const items = pendingItems(state.bookings)
  const count = (k: Pending['kind']) => items.filter(i => i.kind === k).length
  return (
    <div>
      <PageHeader eyebrow="Pending actions" title="What needs you" subtitle="Your next steps first, then items waiting on Admin, the member or Finance." />
      <div className="mb-5"><Chips label="Filter" value={kind} onChange={setKind} options={[{ value: 'all', label: 'All', count: items.length }, { value: 'action', label: 'Action needed', count: count('action') }, { value: 'waiting', label: 'Waiting on others', count: count('waiting') }, { value: 'payment', label: 'Payments', count: count('payment') }]} /></div>
      <PendingList items={items.filter(i => kind === 'all' || i.kind === kind)} />
    </div>
  )
}
