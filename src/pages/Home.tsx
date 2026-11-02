import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle, ArrowRight, BadgeCheck, Bell, CalendarDays, CheckCircle2, ChevronRight, ClipboardCheck, Clock, Copy, FileText, History, Hourglass,
  MapPin, MessageSquare, MoreHorizontal, Phone, Plus, Users, UsersRound, Wallet,
} from 'lucide-react'
import { useApp } from '../data/store'
import {
  actor, anniversary, apptStart, balance, nextAppointment, pendingApprovals, plan, unpaidBalance, unpaidInvoices, invoiceTotals, visibleRequests, visibleDocuments,
} from '../data/selectors'
import { cityName, execById, categoryName } from '../data/config'
import { ArrowLink, Avatar, Badge, Button, Card, EmptyState, Meter, SectionHeading, StatusBadge, useUI } from '../components/ui'
import { ContactModal } from '../components/ContactModal'
import { cx, fmtDate, fmtDateTime, fmtTime, greeting, inr } from '../lib/format'

export default function Home() {
  const { state } = useApp()
  const a = actor(state)
  if (a.kind === 'delegate') return <DelegateHome />
  return <MemberHome />
}

function MemberHome() {
  const { state } = useApp()
  const { toast } = useUI()
  const [contact, setContact] = useState(false)
  const p = plan(state)
  const m = state.membership
  const hrs = balance(state, 'hours')
  const con = balance(state, 'consult')
  const doc = balance(state, 'doc')
  const approvals = pendingApprovals(state)
  const unpaid = unpaidBalance(state)
  const overdue = unpaidInvoices(state).filter(i => invoiceTotals(i, state).status === 'overdue')
  const next = nextAppointment(state)
  const pe = execById(m.peId)!
  const recent = visibleRequests(state).filter(r => r.kind !== 'cancellation').sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4)
  const nextIsSoon = !!next && apptStart(next).getTime() - Date.now() < 36 * 3600000
  const attention = [
    approvals.length > 0 && { icon: CheckCircle2, tone: 'warn', label: `${approvals.length} approval${approvals.length > 1 ? 's' : ''} pending`, to: '/requests?status=awaiting_approval' },
    overdue.length > 0 && { icon: AlertCircle, tone: 'bad', label: <>{overdue.length} overdue invoice <span className="text-bad">({inr(overdue.reduce((a, i) => a + invoiceTotals(i, state).due, 0))})</span></>, to: '/payments?tab=invoices' },
    nextIsSoon && { icon: CalendarDays, tone: 'neutral', label: `Appointment ${apptStart(next!).toDateString() === new Date().toDateString() ? 'today' : 'coming up'} — ${next!.title}`, to: `/appointments/${next!.id}` },
    ...state.notifications.filter(n => !n.read && !['approval', 'payment_due'].includes(n.type)).slice(0, 1).map(n => ({ icon: Bell, tone: 'neutral', label: n.title, to: n.link })),
  ].filter(Boolean) as { icon: typeof Bell; tone: string; label: React.ReactNode; to: string }[]

  return (
    <div className="space-y-6">
      {/* Welcome */}
      <section className="ambient relative -mx-4 overflow-hidden border-y border-line sm:mx-0 sm:rounded-3xl sm:border animate-fade-up">
        <div className="absolute inset-y-0 right-0 hidden w-[60%] md:block">
          <img src="/hero-parents.jpg" alt="" className="h-full w-full object-cover object-[45%_30%] [mask-image:linear-gradient(to_right,transparent_0%,black_45%)]" />
        </div>
        <img src="/hero-parents.jpg" alt="" className="h-40 w-full object-cover object-[50%_30%] md:hidden" />
        <div className="relative max-w-xl px-6 py-8 sm:px-10 sm:py-11">
          <h1 className="serif text-[2.2rem] leading-tight sm:text-5xl">{greeting()}, <em className="text-gold">{state.member.firstName}</em></h1>
          <p className="mt-3 max-w-md text-[15.5px] text-mute">Your personal concierge for family care, property, financial and everyday support in India.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button to="/request/new" icon={<Plus className="size-4" />} className="rounded-xl">Request Assistance</Button>
            <Button to="/consultations" variant="secondary" icon={<CalendarDays className="size-4" />} className="rounded-xl">Book Consultation</Button>
          </div>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-[300px_1fr]">
        {/* Membership card */}
        <div className="brand-panel relative flex flex-col overflow-hidden rounded-2xl border border-line p-6">
          <span className="w-fit rounded-md bg-raised px-2.5 py-1 text-[12.5px] text-mute">My Membership</span>
          <p className="serif mt-4 text-[2rem] leading-tight">{p.name}</p>
          <p className="mt-2 flex items-center gap-2 text-sm text-mute">Member ID <span className="font-medium tracking-wide text-ivory">{m.memberNo}</span>
            <button aria-label="Copy member ID" className="rounded p-1 hover:bg-raised" onClick={() => { navigator.clipboard?.writeText(m.memberNo).catch(() => {}); toast({ tone: 'ok', title: 'Member ID copied' }) }}><Copy className="size-3.5" /></button>
          </p>
          <div className="mt-3"><StatusBadge status={m.status} /></div>
          <dl className="mt-5 divide-y divide-line text-sm">
            <div className="flex items-center gap-3 py-2.5"><CalendarDays className="size-4 text-mute" aria-hidden /><dt className="flex-1 text-mute">Valid till</dt><dd>{fmtDate(m.validUntil)}</dd></div>
            <div className="flex items-center gap-3 py-2.5"><History className="size-4 text-mute" aria-hidden /><dt className="flex-1 text-mute">Plan anniversary</dt><dd>{fmtDate(anniversary(state), { day: 'numeric', month: 'long' })}</dd></div>
            <div className="flex items-center gap-3 py-2.5"><MapPin className="size-4 text-mute" aria-hidden /><dt className="flex-1 text-mute">Home city</dt><dd>{cityName(state.member.homeCity)}</dd></div>
          </dl>
          <Button to="/membership" variant="secondary" className="mt-5 w-full rounded-xl" iconRight={<ArrowRight className="size-4" />}>View Membership</Button>
          <CityArt className="pointer-events-none mt-6 h-24 w-full text-ivory opacity-[0.18]" />
        </div>

        <div className="min-w-0 space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <h2 className="serif text-2xl sm:text-[1.75rem]">My Benefits at a Glance</h2>
            <ArrowLink to="/membership?tab=ledger">View detailed usage & ledger</ArrowLink>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            <Benefit to="/membership?tab=ledger&ent=hours" icon={<Hourglass className="size-[18px]" />} label="Executive Hours" value={<>{hrs.available} <span className="text-lg text-mute">/ {hrs.total} h</span></>} sub={`${hrs.available} available · ${hrs.held} on hold`} pct={hrs.available / hrs.total} />
            <Benefit to="/consultations" icon={<Users className="size-[18px]" />} label="Consultation Credits" value={<>{con.available} <span className="text-lg text-mute">/ {con.total}</span></>} sub={`${con.available} remaining this benefit year`} pct={con.available / con.total} />
            <Benefit to="/membership?tab=ledger&ent=doc" icon={<FileText className="size-[18px]" />} label="Documentation Credit" value={inr(doc.available)} sub={`of ${inr(doc.total)} · eligible paperwork, not cash`} pct={doc.available / doc.total} />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Link to="/requests?status=awaiting_approval" className="group flex items-center gap-4 rounded-2xl border border-line bg-tint-warn p-5 transition-colors hover:border-line2">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-raised text-warn"><ClipboardCheck className="size-5" aria-hidden /></span>
              <span className="min-w-0 flex-1"><span className="block font-medium text-ivory">Pending Approvals</span><span className="serif block text-3xl text-warn">{approvals.length}</span><span className="block truncate text-[13px] text-mute">{approvals.length ? 'Requests need your action' : 'Nothing needs you right now'}</span></span>
              <ChevronRight className="size-5 text-dim transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
            <Link to="/payments?tab=invoices" className="group flex items-center gap-4 rounded-2xl border border-line bg-tint-bad p-5 transition-colors hover:border-line2">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-raised text-bad"><Wallet className="size-5" aria-hidden /></span>
              <span className="min-w-0 flex-1"><span className="block font-medium text-ivory">Outstanding Payments</span>
                <span className="flex flex-wrap items-center gap-3"><span className={cx('serif text-3xl', unpaid ? 'text-bad' : 'text-ivory')}>{inr(unpaid)}</span>{overdue.length > 0 && <Badge tone="red">{overdue.length} invoice overdue</Badge>}</span>
              </span>
              <ChevronRight className="size-5 text-dim transition-transform group-hover:translate-x-0.5" aria-hidden />
            </Link>
          </div>
          <p className="text-[12px] text-dim">Benefit year {fmtDate(m.benefitYearStart)} – {fmtDate(m.benefitYearEnd)} · balances from your entitlement ledger (grants, holds, usage, reversals) as of {fmtDateTime(new Date().toISOString())}.</p>
        </div>
      </section>

      <section className="grid gap-5 lg:grid-cols-3">
        <Card className="p-5">
          <SectionHeading title={<span className="serif flex items-center gap-2 text-xl"><CalendarDays className="size-5 text-gold" aria-hidden />Next Appointment</span>} action={<ArrowLink to="/appointments">All</ArrowLink>} />
          {next ? (
            <Link to={`/appointments/${next.id}`} className="flex gap-4 rounded-xl border border-line bg-bg2 p-4 transition-colors hover:border-line2">
              <div className="grid w-14 shrink-0 place-items-center self-start rounded-lg bg-raised py-2 text-center">
                <span className="text-[11px] uppercase tracking-wider text-mute">{apptStart(next).toLocaleDateString('en-IN', { month: 'short' })}</span>
                <span className="serif text-2xl leading-none">{apptStart(next).getDate()}</span>
              </div>
              <div className="min-w-0 flex-1 text-[13px]">
                <p className="text-[15px] font-medium text-ivory">{next.title}</p>
                <p className="text-mute">For {state.beneficiaries.find(b => b.id === next.beneficiaryId)?.name}</p>
                <p className="mt-1 flex items-center gap-1.5 text-mute"><MapPin className="size-3.5" aria-hidden />{next.mode === 'online' ? 'Online' : cityName(next.city)}</p>
                <p className="flex items-center gap-1.5 text-mute"><Clock className="size-3.5" aria-hidden />{fmtTime(next.start)} – {fmtTime(next.end)}</p>
                <div className="mt-2"><StatusBadge status={next.status} /></div>
              </div>
              <ChevronRight className="size-5 self-center text-dim" aria-hidden />
            </Link>
          ) : <EmptyState title="No upcoming appointments" action={<Button size="sm" to="/request/new">Request assistance</Button>} />}
        </Card>
        <Card className="p-5">
          <SectionHeading title={<span className="serif flex items-center gap-2 text-xl"><Bell className="size-5 text-gold" aria-hidden />Needs Your Attention</span>} action={<ArrowLink to="/notifications">All</ArrowLink>} />
          {attention.length ? (
            <ul className="space-y-2">
              {attention.slice(0, 4).map((x, i) => (
                <li key={i}><Link to={x.to} className={cx('group flex items-center gap-3 rounded-xl px-3 py-3 text-sm transition-colors hover:ring-1 hover:ring-line2', x.tone === 'warn' ? 'bg-tint-warn' : x.tone === 'bad' ? 'bg-tint-bad' : 'bg-bg2')}>
                  <x.icon className={cx('size-5 shrink-0', x.tone === 'warn' ? 'text-warn' : x.tone === 'bad' ? 'text-bad' : 'text-mute')} aria-hidden />
                  <span className="min-w-0 flex-1 truncate text-ivory">{x.label}</span>
                  <ArrowRight className="size-4 text-dim transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link></li>
              ))}
            </ul>
          ) : <p className="py-4 text-sm text-mute">You’re all caught up.</p>}
        </Card>
        <Card className="p-5">
          <SectionHeading title={<span className="serif flex items-center gap-2 text-xl"><UsersRound className="size-5 text-gold" aria-hidden />Your Personal Executive</span>} />
          <div className="flex items-center gap-4">
            <span className="relative shrink-0"><Avatar name={pe.name} src={pe.photo} size={84} /><span className="absolute bottom-1 right-1 size-3.5 rounded-full border-2 border-surface bg-ok" title="Available today" /></span>
            <div className="min-w-0">
              <p className="text-lg font-medium text-ivory">{pe.name}</p>
              <p className="text-[13px] text-mute">{pe.role} · {cityName(pe.city)}</p>
              {pe.bgCheck && <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-raised px-2.5 py-1 text-[12px] text-ivory"><BadgeCheck className="size-3.5 text-ok" aria-hidden />Background verified ({fmtDate(pe.bgCheck.date, { month: 'short', year: 'numeric' })})</p>}
            </div>
          </div>
          <div className="mt-5 grid grid-cols-[1fr_1fr_auto] gap-2">
            <Button variant="secondary" size="sm" className="rounded-xl" icon={<Phone className="size-4" />} onClick={() => setContact(true)}>Call</Button>
            <Button variant="secondary" size="sm" className="rounded-xl" icon={<MessageSquare className="size-4" />} to="/messages">Message</Button>
            <Button variant="secondary" size="sm" className="rounded-xl" aria-label="Your concierge team" to="/team"><MoreHorizontal className="size-4" /></Button>
          </div>
          <p className="mt-3 text-[12px] text-dim">{pe.workingHours}</p>
        </Card>
      </section>

      <Card className="p-5">
        <SectionHeading title={<span className="serif text-xl">Recent requests</span>} action={<ArrowLink to="/requests?status=all">All requests</ArrowLink>} />
        <ul className="grid gap-2 md:grid-cols-2">
          {recent.map(r => (
            <li key={r.id}><Link to={`/requests/${r.id}`} className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 transition-colors hover:border-line2">
              <span className="min-w-0 flex-1"><span className="block truncate text-sm text-ivory">{r.title}</span><span className="text-[12px] text-dim">{r.id} · {fmtDate(r.createdAt)}</span></span>
              <StatusBadge status={r.status} />
            </Link></li>
          ))}
        </ul>
      </Card>
      <ContactModal exec={pe} open={contact} onClose={() => setContact(false)} />
    </div>
  )
}

function Benefit({ to, icon, label, value, sub, pct }: { to: string; icon: React.ReactNode; label: string; value: React.ReactNode; sub: string; pct: number }) {
  return (
    <Link to={to} className="group flex flex-col rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-line2">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-full bg-raised text-gold">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium text-ivory">{label}</span>
          <span className="serif mt-1 block text-[1.75rem] leading-tight text-ivory tabular-nums">{value}</span>
          <span className="block text-[12.5px] text-mute">{sub}</span>
        </span>
        <span className="grid size-8 shrink-0 place-items-center self-center rounded-full bg-raised text-mute transition-transform group-hover:translate-x-0.5"><ChevronRight className="size-4" aria-hidden /></span>
      </div>
      <div className="mt-4"><Meter value={Math.round(pct * 100)} max={100} label={`${label} remaining`} /></div>
    </Link>
  )
}

// Minimal line drawing of a heritage skyline (Charminar-inspired) for the membership card.
function CityArt({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 240 90" className={className} fill="none" stroke="currentColor" strokeWidth="1" aria-hidden>
      <path d="M0 88h240" />
      <path d="M78 88V40h84v48M78 40h84M90 88V62a12 12 0 0 1 24 0v26M126 88V62a12 12 0 0 1 24 0v26M84 52h72" />
      <path d="M72 88V22h8v66M160 88V22h8v66M70 22h12M158 22h12M76 22V8M164 22V8M73 12a3 3 0 0 1 6 0M161 12a3 3 0 0 1 6 0" />
      <path d="M108 40c0-10 24-10 24 0M120 30v-6" />
      <path d="M14 88V64h20v24M18 64l6-8 6 8M196 88V58h26v30M200 58c0-8 18-8 18 0M209 50v-4" />
    </svg>
  )
}

function DelegateHome() {
  const { state } = useApp()
  const a = actor(state)
  if (a.kind !== 'delegate') return null
  const d = a.delegate
  const reqs = visibleRequests(state)
  const docs = visibleDocuments(state)
  const next = nextAppointment(state)
  return (
    <div className="space-y-8">
      <header>
        <p className="eyebrow mb-2">Delegate access</p>
        <h1 className="serif text-4xl">{greeting()}, {a.name.split(' ')[0]}.</h1>
        <p className="mt-2 max-w-2xl text-mute">You’re helping {state.member.name}’s family. You can only see what {state.member.firstName} has shared with you, until {fmtDate(d.expiresAt)}.</p>
      </header>
      <div className="grid gap-5 md:grid-cols-2">
        <Card className="p-6">
          <SectionHeading title="What you can do" />
          <ul className="space-y-2 text-sm text-mute">
            <li>• Request services: {d.permissions.serviceCategories.map(categoryName).join(', ') || 'none'}</li>
            <li>• For: {d.permissions.beneficiaryIds.map(id => state.beneficiaries.find(b => b.id === id)?.name).join(', ') || 'no one'}</li>
            <li>• Approve charges: {d.permissions.approvals ? 'Yes' : 'No — the member approves'}</li>
            <li>• Track visits: {d.permissions.visits ? 'Yes' : 'No'} · Share visit OTP: {d.permissions.otp ? 'Yes' : 'No'}</li>
            <li>• Documents: {docs.length ? docs.map(x => x.name).join(', ') : 'none'}</li>
          </ul>
          <div className="mt-5 flex gap-2"><Button to="/services">Request a service</Button><Button variant="secondary" to="/documents">Shared documents</Button></div>
        </Card>
        <Card className="p-6">
          <SectionHeading title="Next visit" />
          {next ? (
            <div>
              <p className="text-ivory">{next.title}</p>
              <p className="text-sm text-mute">{fmtDate(next.date)} · {fmtTime(next.start)} · {cityName(next.city)}</p>
              <div className="mt-4 flex gap-2"><Button size="sm" variant="secondary" to={`/appointments/${next.id}`}>Details</Button>{next.visit && <Button size="sm" to={`/requests/${next.requestId}/visit`}>Visit status</Button>}</div>
            </div>
          ) : <p className="text-sm text-mute">No visits you can see.</p>}
        </Card>
      </div>
      <Card className="p-6">
        <SectionHeading title="Requests you can see" action={<ArrowLink to="/requests">All</ArrowLink>} />
        {reqs.length ? <ul className="divide-y divide-line">{reqs.slice(0, 5).map(r => <li key={r.id}><Link to={`/requests/${r.id}`} className="flex items-center justify-between gap-3 py-3 text-sm hover:text-gold-soft"><span>{r.title} <span className="text-dim">· {r.id}</span></span><StatusBadge status={r.status} /></Link></li>)}</ul> : <EmptyState icon={<FileText className="size-6" />} title="Nothing shared yet" />}
      </Card>
    </div>
  )
}
