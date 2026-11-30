import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Bell, Camera, ChevronRight, Lock, LogOut, Mail, MessageSquarePlus, Pencil, Phone, Search, ShieldCheck, Users, X } from 'lucide-react'
import { Avatar, Badge, Button, Card, ConfirmDialog, EmptyState, Field, Input, KV, PageHeader, SectionHeading, Select, StatusBadge, useUI } from '../../components/ui'
import { cx, fmtDate, inr, relTime } from '../../lib/format'
import { outstanding, payable, PAY_META, SUPPORT, type Member, type PayStatus, type PEProfile } from './peData'
import { usePE } from './peStore'
import { BookingRow, byTime, Chips, IssueModal, PayPill, tel, today, who } from './PEApp'

// ---------- Members ----------
const PAGE = 6

export function PEMembers() {
  const { state } = usePE()
  const [sp, setSp] = useSearchParams()
  const [shown, setShown] = useState(PAGE)
  const f = { q: sp.get('q') || '', plan: sp.get('plan') || '', status: sp.get('status') || '', sort: sp.get('sort') || 'name' }
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }); setShown(PAGE) }
  const stats = (m: Member) => {
    const mine = state.bookings.filter(b => b.memberId === m.id)
    const upcoming = mine.filter(b => b.date >= today() && !['completed', 'cancelled', 'rejected'].includes(b.status)).length
    const last = mine.filter(b => b.status === 'completed').sort(byTime).pop()?.date
    return { upcoming, last }
  }
  const q = f.q.trim().toLowerCase()
  const list = state.members
    .filter(m => (!q || [m.name, m.memberNo, m.phone.replace(/\s/g, '')].some(x => x.toLowerCase().includes(q.replace(/\s/g, '')))) && (!f.plan || m.plan === f.plan) && (!f.status || m.status === f.status))
    .map(m => ({ m, ...stats(m) }))
    .sort((a, b) => f.sort === 'upcoming' ? b.upcoming - a.upcoming : f.sort === 'last' ? (b.last ?? '').localeCompare(a.last ?? '') : a.m.name.localeCompare(b.m.name))
  const plans = [...new Set(state.members.map(m => m.plan))].sort()
  const filtered = f.q || f.plan || f.status || f.sort !== 'name'
  return (
    <div>
      <PageHeader eyebrow="Members" title="My members" subtitle="Members assigned to you, with the family and delegates you may serve." />
      <div className="mb-5 grid grid-cols-2 gap-2 lg:grid-cols-[1fr_190px_210px_200px_auto]">
        <div className="relative col-span-2 lg:col-span-1"><Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-dim" aria-hidden /><Input aria-label="Search members" value={f.q} onChange={e => set('q', e.target.value)} placeholder="Name, member ID or phone" className="pl-10" /></div>
        <Select aria-label="Plan" value={f.plan} onChange={e => set('plan', e.target.value)}><option value="">All plans</option>{plans.map(p => <option key={p}>{p}</option>)}</Select>
        <Select aria-label="Membership status" value={f.status} onChange={e => set('status', e.target.value)}><option value="">All statuses</option><option value="active">Active</option><option value="cancellation_requested">Cancelling</option></Select>
        <Select aria-label="Sort" value={f.sort} onChange={e => set('sort', e.target.value)}><option value="name">Name A–Z</option><option value="upcoming">Most upcoming</option><option value="last">Recent service</option></Select>
        <Button variant="secondary" disabled={!filtered} onClick={() => { setSp({}, { replace: true }); setShown(PAGE) }} icon={<X className="size-4" />}>Clear</Button>
      </div>
      <p className="mb-3 text-[13px] text-dim" aria-live="polite">{list.length} member{list.length === 1 ? '' : 's'}</p>
      {list.length ? (
        <>
          <ul className="grid gap-3 md:grid-cols-2">
            {list.slice(0, shown).map(({ m, upcoming, last }) => {
              const fam = m.people.filter(p => p.kind === 'family'), del = m.people.filter(p => p.kind === 'delegate')
              return (
                <li key={m.id}><Link to={`/pe/members/${m.id}`} className="group flex gap-4 rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-line2">
                  <Avatar name={m.name} src={m.photo} size={52} />
                  <div className="min-w-0 flex-1 text-[13px]">
                    <div className="flex flex-wrap items-center gap-2"><p className="serif text-lg text-ivory">{m.name}</p><StatusBadge status={m.status} /></div>
                    <p className="text-mute">{m.memberNo} · {m.plan}</p>
                    <p className="text-mute">{m.phone}</p>
                    <p className="mt-2 text-dim">{fam.length ? `Family: ${fam.map(p => p.name).join(', ')}` : 'No family members'} · {del.length ? `Delegates: ${del.map(p => p.name).join(', ')}` : 'No delegates'}</p>
                    <p className="mt-2 flex flex-wrap gap-2"><Badge tone={upcoming ? 'gold' : 'neutral'} dot={false}>{upcoming} upcoming</Badge><Badge tone="neutral" dot={false}>Last service {last ? fmtDate(last, { day: 'numeric', month: 'short' }) : '—'}</Badge></p>
                  </div>
                  <ChevronRight className="size-5 self-center text-dim transition-transform group-hover:translate-x-0.5" aria-hidden />
                </Link></li>
              )
            })}
          </ul>
          {shown < list.length && <div className="mt-5 text-center"><Button variant="secondary" onClick={() => setShown(shown + PAGE)}>Load more · {list.length - shown} remaining</Button></div>}
        </>
      ) : <EmptyState icon={<Users className="size-7" />} title="No members match" body="Try another name, ID or filter." action={<Button variant="secondary" onClick={() => setSp({}, { replace: true })}>Clear filters</Button>} />}
    </div>
  )
}

export function PEMemberDetail() {
  const { id } = useParams()
  const { state } = usePE()
  const m = state.members.find(x => x.id === id)
  if (!m) return <EmptyState className="my-10" title="Member not found" body="This member isn’t assigned to you." action={<Button to="/pe/members" variant="secondary">Back to members</Button>} />
  const mine = state.bookings.filter(b => b.memberId === m.id)
  const upcoming = mine.filter(b => !['completed', 'cancelled', 'rejected'].includes(b.status)).sort(byTime)
  const previous = mine.filter(b => ['completed', 'cancelled', 'rejected'].includes(b.status)).sort((a, b) => -byTime(a, b))
  const people = (kind: 'family' | 'delegate') => m.people.filter(p => p.kind === kind)
  return (
    <div>
      <PageHeader back={{ to: '/pe/members', label: 'My members' }} eyebrow={`${m.memberNo} · ${m.plan}`}
        title={<span className="flex items-center gap-4"><Avatar name={m.name} src={m.photo} size={56} />{m.name}</span>}
        actions={<>
          <Button icon={<Phone className="size-4" />} onClick={() => (window.location.href = tel(m.phone))}>Call member</Button>
          <Button variant="secondary" to={`/pe/bookings?q=${encodeURIComponent(m.name)}`}>View bookings</Button>
          <Button variant="secondary" to={`/pe/history?q=${encodeURIComponent(m.name)}`}>Service history</Button>
        </>} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <div className="space-y-5">
          <Card className="p-5"><SectionHeading title="Personal & contact" />
            <KV items={[['Name', m.name], ['Member ID', m.memberNo], ['Preferred language', m.language], ['Home', m.city], ['Mobile', <a className="link" href={tel(m.phone)}>{m.phone}</a>], ['Email', <a className="link" href={`mailto:${m.email}`}>{m.email}</a>], ['Service address', m.address]]} />
          </Card>
          <Card className="p-5"><SectionHeading title="Membership" />
            <KV items={[['Plan', m.plan], ['Status', <StatusBadge status={m.status} />], ['Valid till', fmtDate(m.validTill)], ['Plan anniversary', m.anniversary]]} />
          </Card>
          <Card className="p-5"><SectionHeading title="Preferences & instructions" /><p className="text-sm">{m.preferences}</p></Card>
          {(['family', 'delegate'] as const).map(kind => (
            <Card key={kind} className="p-5"><SectionHeading title={kind === 'family' ? 'Family members' : 'Authorised delegates'} sub={kind === 'delegate' ? 'Can act only within the scope the member granted' : undefined} />
              {people(kind).length ? <ul className="divide-y divide-line">{people(kind).map(p => (
                <li key={p.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                  <Avatar name={p.name} size={36} />
                  <div className="min-w-0 flex-1 text-[13px]"><p className="text-[14.5px] text-ivory">{p.name} <span className="text-mute">· {p.relationship}</span></p>{p.scope && <p className="text-mute">Scope: {p.scope}</p>}{p.notes && <p className="text-dim">{p.notes}</p>}</div>
                  <Button size="sm" variant="secondary" aria-label={`Call ${p.name}`} onClick={() => (window.location.href = tel(p.phone))} icon={<Phone className="size-4" />}>Call</Button>
                </li>))}</ul> : <p className="text-sm text-dim">None on record.</p>}
            </Card>
          ))}
          <p className="flex gap-2 text-[12px] text-dim"><Lock className="size-4 shrink-0" />Payment details, identity documents and vault files aren’t shared with PEs unless the member shares them for a specific booking.</p>
        </div>
        <div className="space-y-5">
          <Card className="p-5"><SectionHeading title="Upcoming & active bookings" />{upcoming.length ? <ul className="space-y-2">{upcoming.map(b => <li key={b.id}><BookingRow b={b} /></li>)}</ul> : <p className="text-sm text-dim">No upcoming bookings.</p>}</Card>
          <Card className="p-5"><SectionHeading title="Previous bookings & service history" />{previous.length ? <ul className="space-y-2">{previous.map(b => <li key={b.id}><BookingRow b={b} /></li>)}</ul> : <p className="text-sm text-dim">No previous services.</p>}</Card>
        </div>
      </div>
    </div>
  )
}

// ---------- Payments ----------
export function PEPayments() {
  const { state } = usePE()
  const [sp, setSp] = useSearchParams()
  const status = (sp.get('status') || 'all') as 'all' | PayStatus
  const q = (sp.get('q') || '').toLowerCase()
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }) }
  const pool = state.bookings.filter(b => b.status !== 'rejected')
  const list = pool.filter(b => (status === 'all' || b.payment.status === status) && (!q || [b.id, who(state, b).member.name, b.serviceName].some(x => x.toLowerCase().includes(q)))).sort((a, b) => -byTime(a, b))
  const sum = (f: (b: typeof pool[number]) => number) => inr(pool.filter(b => b.status !== 'cancelled').reduce((a, b) => a + f(b), 0))
  return (
    <div>
      <PageHeader eyebrow="Payments" title="Payments" subtitle="Payment status of your bookings. View only — invoicing and collection are handled by Finance." />
      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[['Total service value', sum(b => b.payment.total)], ['Covered by memberships', sum(b => b.payment.covered)], ['Additional payable', sum(payable)], ['Outstanding', sum(outstanding)]].map(([k, v], i) => (
          <Card key={k} className="p-4"><p className="text-[13px] text-mute">{k}</p><p className={cx('mt-1 text-2xl font-medium', i === 3 && 'text-bad')}>{v}</p></Card>
        ))}
      </div>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Chips label="Payment status" value={status} onChange={v => set('status', v === 'all' ? '' : v)} options={[{ value: 'all' as const, label: 'All', count: pool.length }, ...(Object.keys(PAY_META) as PayStatus[]).map(s => ({ value: s, label: PAY_META[s].label, count: pool.filter(b => b.payment.status === s).length }))]} />
        <div className="relative sm:ml-auto sm:w-72"><Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-dim" aria-hidden /><Input aria-label="Search payments" value={sp.get('q') || ''} onChange={e => set('q', e.target.value)} placeholder="Booking ID, member, service" className="pl-10" /></div>
      </div>
      {list.length ? (
        <Card className="overflow-hidden">
          <table className="w-full text-left text-[13.5px]">
            <thead className="hidden border-b border-line text-[12px] uppercase tracking-wider text-dim md:table-header-group"><tr>{['Booking', 'Member · service', 'Total', 'Covered', 'Payable', 'Outstanding', 'Status', 'Method'].map(h => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {list.map(b => (
                <tr key={b.id} className="grid grid-cols-2 gap-x-3 gap-y-1 px-4 py-3 md:table-row md:p-0 [&>td]:md:px-4 [&>td]:md:py-3">
                  <td><Link to={`/pe/bookings/${b.id}`} className="link">{b.id}</Link>{b.status === 'cancelled' && <span className="ml-1 text-[11.5px] text-dim">(cancelled)</span>}</td>
                  <td className="col-span-2 row-start-2 md:col-auto"><span className="text-ivory">{who(state, b).member.name}</span><span className="block text-[12.5px] text-mute">{b.serviceName}</span></td>
                  <td><span className="text-dim md:hidden">Total </span>{inr(b.payment.total)}</td>
                  <td><span className="text-dim md:hidden">Covered </span>{inr(b.payment.covered)}</td>
                  <td><span className="text-dim md:hidden">Payable </span>{inr(payable(b))}</td>
                  <td className={outstanding(b) ? 'text-bad' : ''}><span className="text-dim md:hidden">Outstanding </span>{inr(outstanding(b))}</td>
                  <td className="col-start-2 row-start-1 text-right md:text-left"><PayPill s={b.payment.status} /></td>
                  <td className="text-mute">{b.payment.method ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      ) : <EmptyState title="No payment records match" action={<Button variant="secondary" onClick={() => setSp({}, { replace: true })}>Clear filters</Button>} />}
      <p className="mt-4 text-[12px] text-dim">PEs don’t collect payments. If a member asks to pay you, direct them to the payment link in their portal or the ops desk.</p>
    </div>
  )
}

// ---------- Notifications ----------
export function PENotifications() {
  const { state, actions } = usePE()
  const nav = useNavigate()
  const [tab, setTab] = useState<'all' | 'unread'>('all')
  const unread = state.notifications.filter(n => !n.read).length
  const list = state.notifications.filter(n => tab === 'all' || !n.read)
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Notifications" title="Notifications" subtitle={`${unread} unread`} actions={<Button variant="secondary" size="sm" disabled={!unread} onClick={() => actions.markAllRead()}>Mark all as read</Button>} />
      <div className="mb-4"><Chips label="Show" value={tab} onChange={setTab} options={[{ value: 'all', label: 'All', count: state.notifications.length }, { value: 'unread', label: 'Unread', count: unread }]} /></div>
      {list.length ? (
        <Card as="div" className="divide-y divide-line">
          {list.map(n => (
            <div key={n.id} className="flex items-start gap-3 p-4">
              <span className={cx('mt-2 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-gold')} aria-label={n.read ? undefined : 'Unread'} />
              <button className="min-w-0 flex-1 text-left" onClick={() => { actions.markRead(n.id); nav(n.bookingId ? `/pe/bookings/${n.bookingId}` : '/pe') }}>
                <span className={cx('block text-[14.5px]', n.read ? 'text-mute' : 'text-ivory')}>{n.title}</span>
                <span className="block text-[13px] text-dim">{n.body}</span>
                <span className="block text-[12px] text-dim">{relTime(n.at)}</span>
              </button>
              {!n.read && <Button size="sm" variant="ghost" onClick={() => actions.markRead(n.id)}>Mark read</Button>}
            </div>
          ))}
        </Card>
      ) : <EmptyState icon={<Bell className="size-7" />} title="You’re all caught up" body="No unread notifications." />}
    </div>
  )
}

// ---------- Profile ----------
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE = /^\+91\s?[6-9]\d{4}\s?\d{5}$/

export function PEProfilePage() {
  const { state, actions } = usePE()
  const { toast } = useUI()
  const nav = useNavigate()
  const p = state.profile
  const [edit, setEdit] = useState<PEProfile | null>(null)
  const [errs, setErrs] = useState<Partial<Record<keyof PEProfile, string>>>({})
  const [logout, setLogout] = useState(false)
  const completed = state.bookings.filter(b => b.status === 'completed').length
  const save = () => {
    if (!edit) return
    const e: typeof errs = {
      email: EMAIL.test(edit.email.trim()) ? undefined : 'Enter a valid email address',
      phone: PHONE.test(edit.phone.trim()) ? undefined : 'Enter an Indian mobile number, e.g. +91 98490 45678',
      languages: edit.languages.trim() ? undefined : 'List at least one language',
    }
    setErrs(e)
    if (Object.values(e).some(Boolean)) return
    actions.saveProfile({ ...edit, email: edit.email.trim(), phone: edit.phone.trim(), languages: edit.languages.trim() })
    setEdit(null); toast({ tone: 'ok', title: 'Profile saved' })
  }
  const photo = (f?: File) => {
    if (!f) return
    if (!f.type.startsWith('image/') || f.size > 2_000_000) return toast({ tone: 'bad', title: 'Choose an image under 2 MB' })
    const r = new FileReader()
    r.onload = () => setEdit(x => x && { ...x, photo: String(r.result) })
    r.readAsDataURL(f)
  }
  const v = edit ?? p
  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader eyebrow="Profile" title="My profile" actions={edit ? <><Button variant="secondary" onClick={() => { setEdit(null); setErrs({}) }}>Cancel</Button><Button onClick={save}>Save changes</Button></> : <Button variant="secondary" icon={<Pencil className="size-4" />} onClick={() => setEdit({ ...p })}>Edit profile</Button>} />
      <Card className="mb-5 flex flex-col items-start gap-5 p-6 sm:flex-row sm:items-center">
        <div className="relative">
          <Avatar name={v.name} src={v.photo} size={88} />
          {edit && <label className="absolute -bottom-1 -right-1 grid size-9 cursor-pointer place-items-center rounded-full border border-line2 bg-surface text-gold hover:bg-raised" title="Change photo"><Camera className="size-4" /><span className="sr-only">Change photo</span><input type="file" accept="image/*" className="sr-only" onChange={e => photo(e.target.files?.[0])} /></label>}
        </div>
        <div><p className="serif text-2xl">{v.name}</p><p className="text-sm text-mute">{v.role} · {v.city} · {v.peId}</p><p className="mt-1 flex items-center gap-1.5 text-[13px] text-ok"><ShieldCheck className="size-4" />Background verified {fmtDate(v.bgCheckDate)}</p><p className="text-[13px] text-dim">{completed} services completed (demo)</p></div>
      </Card>
      <Card className="p-6">
        {edit ? (
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); save() }}>
            <Field label="Email" required error={errs.email} htmlFor="pe-email"><Input id="pe-email" type="email" value={edit.email} onChange={e => setEdit({ ...edit, email: e.target.value })} invalid={!!errs.email} /></Field>
            <Field label="Mobile" required error={errs.phone} htmlFor="pe-phone"><Input id="pe-phone" inputMode="tel" value={edit.phone} onChange={e => setEdit({ ...edit, phone: e.target.value })} invalid={!!errs.phone} /></Field>
            <Field label="Languages" required error={errs.languages} htmlFor="pe-lang" className="sm:col-span-2"><Input id="pe-lang" value={edit.languages} onChange={e => setEdit({ ...edit, languages: e.target.value })} invalid={!!errs.languages} /></Field>
            <p className="text-[12.5px] text-dim sm:col-span-2">Name, PE ID, role, city and service area are set by your supervisor. Ask them for changes.</p>
            <button type="submit" className="sr-only">Save</button>
          </form>
        ) : (
          <KV items={[['PE ID', p.peId], ['Name', p.name], ['Role', p.role], ['Email', p.email], ['Mobile', p.phone], ['City', p.city], ['Service area', p.serviceArea], ['Languages', p.languages], ['Working hours', p.workingHours], ['Supervisor', p.supervisor]]} />
        )}
      </Card>
      <Button className="mt-5" variant="danger" icon={<LogOut className="size-4" />} onClick={() => setLogout(true)}>Log out</Button>
      <ConfirmDialog open={logout} onClose={() => setLogout(false)} title="Log out?" confirmLabel="Log out" onConfirm={() => { actions.logout(); nav('/pe/login') }}>
        You’ll need your PE ID and password to sign in again.
      </ConfirmDialog>
    </div>
  )
}

// ---------- Help & Support ----------
const FAQS = [
  ['Why can’t I start a booking?', 'A booking must be approved by Admin and assigned to you first. In-person visits can only be started on the booking date.'],
  ['The member didn’t receive the OTP.', 'Tap “Resend OTP” on the verification screen. Codes are valid for 10 minutes and allow 5 attempts. If it still fails, call your supervisor — overrides need a reason and a second approver.'],
  ['Who can give me the OTP?', 'Only the member, or the family member / delegate the booking is for. Never accept a code from anyone else.'],
  ['When is a booking complete?', 'After you submit completion, the member or authorised beneficiary confirms it. Until then it stays “Awaiting Member Confirmation”.'],
  ['The member wants to pay me directly.', 'PEs don’t collect payments. Direct the member to the payment link in their portal or the ops desk.'],
  ['How do I reschedule or cancel?', 'Raise an issue with the category “Reschedule request” or “Cancellation request”. Admin decides and you’ll be notified.'],
]

export function PEHelp() {
  const { state } = usePE()
  const [open, setOpen] = useState(false)
  return (
    <div>
      <PageHeader eyebrow="Help & Support" title="How can we help?" actions={<Button icon={<MessageSquarePlus className="size-4" />} onClick={() => setOpen(true)}>Raise an issue</Button>} />
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card className="p-5"><SectionHeading title="Frequently asked questions" />
            <div className="divide-y divide-line">{FAQS.map(([q, a]) => (
              <details key={q} className="group py-3"><summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-[14.5px]">{q}<ChevronRight className="size-4 shrink-0 text-dim transition-transform group-open:rotate-90" /></summary><p className="mt-2 text-sm text-mute">{a}</p></details>
            ))}</div>
          </Card>
          <Card className="p-5"><SectionHeading title="My issues" sub="Issues you raised, newest first" />
            {state.issues.length ? <ul className="divide-y divide-line">{state.issues.map(i => (
              <li key={i.id} className="py-3 text-[13.5px] first:pt-0">
                <div className="flex flex-wrap items-center gap-2"><span className="text-ivory">{i.category}</span><StatusBadge status={i.status} /><span className="text-[12px] text-dim">{i.id} · {relTime(i.at)}</span></div>
                <p className="text-mute">{i.description}</p>
                {i.bookingId && <Link to={`/pe/bookings/${i.bookingId}`} className="text-[12.5px] link">{i.bookingId}</Link>}
              </li>))}</ul> : <p className="text-sm text-dim">No issues raised yet.</p>}
          </Card>
        </div>
        <Card className="h-fit p-5"><SectionHeading title="Contact support" />
          <ul className="space-y-3 text-sm">
            <li className="flex items-center gap-3"><Phone className="size-4 text-gold" /><span className="flex-1">Hyderabad ops desk (24×7)</span><a className="link" href={tel(SUPPORT.desk)}>{SUPPORT.desk}</a></li>
            <li className="flex items-center gap-3"><Phone className="size-4 text-gold" /><span className="flex-1">Supervisor · {SUPPORT.supervisor}</span><a className="link" href={tel(SUPPORT.supervisorPhone)}>Call</a></li>
            <li className="flex items-center gap-3"><Mail className="size-4 text-gold" /><span className="flex-1">Email</span><a className="link" href={`mailto:${SUPPORT.email}`}>{SUPPORT.email}</a></li>
          </ul>
          <p className="mt-4 text-[12.5px] text-dim">Safety emergency during a visit? Call 112 first, then your supervisor.</p>
        </Card>
      </div>
      <IssueModal open={open} onClose={() => setOpen(false)} />
    </div>
  )
}
