import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  AlertTriangle, CheckCircle2, Circle, Clock, FileText, Flag, History, KeyRound, MapPin, Navigation, Phone, PlayCircle, RotateCcw, Search, ShieldCheck, Timer, UserCheck, X,
} from 'lucide-react'
import {
  Badge, Button, Card, Checkbox, ConfirmDialog, EmptyState, Field, Input, KV, Modal, Notice, OtpInput, PageHeader, SectionHeading, Select, SimLabel, Textarea, useUI,
} from '../../components/ui'
import { addDays, cx, fmtDate, fmtDateTime, fmtTime, inr, toISODate, toMin } from '../../lib/format'
import { ACTIVE, EVENT_LABEL, OTP_MAX_ATTEMPTS, OTP_TTL_MIN, outstanding, payable, SERVICE_OTP, STATUS_META, TIMELINE, type Booking, type BookingStatus } from './peData'
import { usePE } from './peStore'
import { BookingRow, byTime, Chips, IssueModal, PayPill, StatusPill, tel, today, who } from './PEApp'

// ---------- List ----------
const FILTERS: { value: string; label: string; match: (b: Booking) => boolean }[] = [
  { value: 'all', label: 'All', match: () => true },
  { value: 'pending_approval', label: 'Pending Admin Approval', match: b => b.status === 'pending_approval' },
  { value: 'assigned', label: 'Approved & Assigned', match: b => b.status === 'assigned' },
  { value: 'upcoming', label: 'Upcoming', match: b => b.status === 'assigned' && b.date > today() },
  { value: 'ongoing', label: 'Ongoing', match: b => ACTIVE.includes(b.status) },
  { value: 'on_the_way', label: 'On the Way', match: b => b.status === 'on_the_way' },
  { value: 'reached', label: 'Reached', match: b => b.status === 'reached' },
  { value: 'in_progress', label: 'In Progress', match: b => b.status === 'in_progress' || b.status === 'otp_verified' },
  { value: 'awaiting_confirmation', label: 'Awaiting Member Confirmation', match: b => b.status === 'awaiting_confirmation' },
  { value: 'on_hold', label: 'On Hold', match: b => b.status === 'on_hold' },
  { value: 'completed', label: 'Completed', match: b => b.status === 'completed' },
  { value: 'cancelled', label: 'Cancelled', match: b => b.status === 'cancelled' || b.status === 'rejected' },
]

export function PEBookings() {
  const { state } = usePE()
  const [sp, setSp] = useSearchParams()
  const f = { status: sp.get('status') || 'all', q: sp.get('q') || '', date: sp.get('date') || '', type: sp.get('type') || '', sort: sp.get('sort') || 'asc' }
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }) }
  const types = [...new Set(state.bookings.map(b => b.serviceType))].sort()
  const q = f.q.trim().toLowerCase()
  const base = state.bookings.filter(b => {
    const { member, ben } = who(state, b)
    return (!q || [b.id, member.name, ben.name, b.serviceName].some(x => x.toLowerCase().includes(q))) && (!f.date || b.date === f.date) && (!f.type || b.serviceType === f.type)
  })
  const active = FILTERS.find(x => x.value === f.status) ?? FILTERS[0]
  const list = base.filter(active.match).sort((a, b) => (f.sort === 'desc' ? -1 : 1) * byTime(a, b))
  const filtered = f.status !== 'all' || f.q || f.date || f.type
  return (
    <div>
      <PageHeader eyebrow="Bookings" title="My bookings" subtitle="Every booking assigned to you or awaiting Admin assignment." />
      <div className="mb-4 grid grid-cols-2 gap-2 lg:grid-cols-[1fr_170px_220px_170px_auto]">
        <div className="relative col-span-2 lg:col-span-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-dim" aria-hidden />
          <Input aria-label="Search bookings" value={f.q} onChange={e => set('q', e.target.value)} placeholder="Booking ID, member or beneficiary" className="pl-10" />
        </div>
        <Input type="date" aria-label="Booking date" value={f.date} onChange={e => set('date', e.target.value)} />
        <Select aria-label="Service type" value={f.type} onChange={e => set('type', e.target.value)}>
          <option value="">All types</option>{types.map(t => <option key={t}>{t}</option>)}
        </Select>
        <Select aria-label="Sort" value={f.sort} onChange={e => set('sort', e.target.value)}>
          <option value="asc">Earliest first</option><option value="desc">Latest first</option>
        </Select>
        <Button variant="secondary" disabled={!filtered} onClick={() => setSp({}, { replace: true })} icon={<X className="size-4" />}>Clear</Button>
      </div>
      <div className="mb-5"><Chips label="Status" value={active.value} onChange={v => set('status', v === 'all' ? '' : v)} options={FILTERS.map(x => ({ value: x.value, label: x.label, count: base.filter(x.match).length }))} /></div>
      <p className="mb-3 text-[13px] text-dim" aria-live="polite">{list.length} booking{list.length === 1 ? '' : 's'}</p>
      {list.length ? <ul className="space-y-2">{list.map(b => <li key={b.id}><BookingRow b={b} showPay /></li>)}</ul>
        : <EmptyState icon={<Search className="size-7" />} title="No bookings match" body="Try another status, date or search term." action={<Button variant="secondary" onClick={() => setSp({}, { replace: true })}>Clear filters</Button>} />}
    </div>
  )
}

// ---------- Detail ----------
type Dialog = 'journey' | 'reached' | 'start' | 'complete' | 'resume' | 'confirm' | 'issue_sim' | 'issue' | 'approve' | 'reject' | null

function elapsed(from?: string) {
  if (!from) return '—'
  const m = Math.max(0, Math.round((Date.now() - new Date(from).getTime()) / 60000))
  return `${Math.floor(m / 60)} h ${m % 60} min`
}

function Timeline({ b }: { b: Booking }) {
  const keys = TIMELINE[b.mode]
  const done = new Map(b.events.map(e => [e.key, e]))
  const stopped = ['cancelled', 'rejected'].includes(b.status)
  const firstOpen = keys.findIndex(k => !done.has(k))
  return (
    <ol className="relative space-y-0">
      {keys.map((k, i) => {
        const e = done.get(k)
        const current = !stopped && i === firstOpen
        return (
          <li key={k} className="relative flex gap-3 pb-4 last:pb-0">
            {i < keys.length - 1 && <span className={cx('absolute left-[9px] top-5 h-full w-px', e ? 'bg-gold/60' : 'bg-line')} aria-hidden />}
            {e ? <CheckCircle2 className="relative size-[19px] shrink-0 text-gold" aria-hidden /> : <Circle className={cx('relative size-[19px] shrink-0', current ? 'text-warn' : 'text-line2')} aria-hidden />}
            <div className="-mt-0.5 text-[13.5px]">
              <p className={e ? 'text-ivory' : current ? 'text-warn' : 'text-dim'}>{EVENT_LABEL[k]}{current && <span className="ml-2 text-[11.5px]">· next</span>}</p>
              {e && <p className="text-[12px] text-dim">{fmtDateTime(e.at)} · {e.by}</p>}
            </div>
          </li>
        )
      })}
      {stopped && <li className="mt-3 flex items-center gap-2 text-[13.5px] text-bad"><X className="size-4" />{EVENT_LABEL[b.status as 'cancelled']}</li>}
    </ol>
  )
}

export function PEBookingDetail() {
  const { id } = useParams()
  const { state, actions } = usePE()
  const { toast } = useUI()
  const nav = useNavigate()
  const [sp, setSp] = useSearchParams()
  const [dialog, setDialog] = useState<Dialog>(null)
  const [idCheck, setIdCheck] = useState(false)
  const [done, setDone] = useState({ notes: '', expLabel: '', expAmount: '', evidence: '' })
  const [doneErr, setDoneErr] = useState<string>()
  const [issueReason, setIssueReason] = useState('')
  const [issueErr, setIssueErr] = useState<string>()
  const [, tick] = useState(0)
  const b = state.bookings.find(x => x.id === id)

  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 30000); return () => clearInterval(t) }, [])
  // ?do=next (from dashboard/schedule buttons) opens the next step's dialog directly.
  useEffect(() => {
    if (!b || sp.get('do') !== 'next') return
    const map: Partial<Record<BookingStatus, Dialog>> = { assigned: b.mode === 'call' ? 'start' : 'journey', on_the_way: 'reached', otp_verified: 'start', in_progress: 'complete', on_hold: 'resume' }
    if (b.status === 'reached') nav(`/pe/bookings/${b.id}/otp`, { replace: true })
    else { setDialog(map[b.status] ?? null); setSp({}, { replace: true }) }
  }, [b, sp, setSp, nav])

  if (!b) return <EmptyState className="my-10" title="Booking not found" body="It may have been removed or isn’t assigned to you." action={<Button to="/pe/bookings" variant="secondary">Back to bookings</Button>} />
  const { member, ben } = who(state, b)
  const call = b.mode === 'call'
  const run = (r: { ok: boolean; error?: string }, title: string, body?: string) => {
    if (r.ok) { toast({ tone: 'ok', title, body }); setDialog(null) } else toast({ tone: 'bad', title: r.error! })
    return r.ok
  }
  const isToday = b.date === today()
  const mins = toMin(b.end) - toMin(b.start)
  const close = () => setDialog(null)

  const step = (() => {
    switch (b.status) {
      case 'pending_approval': return (
        <>
          <Notice tone="warn" title="Pending Admin approval">You can view this booking, but it can’t be started until Admin approves it and assigns it to you. You can’t approve your own bookings.</Notice>
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-sage/50 p-3"><SimLabel>Prototype simulation</SimLabel><span className="text-[13px] text-sage-soft">Act as Admin:</span>
            <Button size="sm" onClick={() => setDialog('approve')}>Approve & assign to me</Button><Button size="sm" variant="danger" onClick={() => setDialog('reject')}>Reject</Button></div>
        </>)
      case 'assigned': return call ? (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => (window.location.href = tel(ben.phone))} variant="secondary" icon={<Phone className="size-4" />}>Call {ben.name.split(' ')[0]}</Button>
          <Button onClick={() => { setIdCheck(false); setDialog('start') }} icon={<PlayCircle className="size-4" />}>Start consultation</Button>
        </div>
      ) : (
        <div>
          <Button onClick={() => setDialog('journey')} disabled={!isToday} icon={<Navigation className="size-4" />}>Start journey</Button>
          {!isToday && <p className="mt-2 text-[12.5px] text-dim">Available on {fmtDate(b.date, { weekday: 'long', day: 'numeric', month: 'short' })}. Review the instructions before then.</p>}
        </div>)
      case 'on_the_way': return (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setDialog('reached')} icon={<MapPin className="size-4" />}>I have reached</Button>
          <Button variant="secondary" onClick={() => (window.location.href = tel(ben.phone))} icon={<Phone className="size-4" />}>Call {ben.name.split(' ')[0]}</Button>
        </div>)
      case 'reached': return (
        <div>
          <p className="mb-3 text-sm text-mute">Ask <span className="text-ivory">{ben.name}</span> for the 6-digit service OTP sent to their registered mobile. The service can’t start without it.</p>
          <Button to={`/pe/bookings/${b.id}/otp`} icon={<KeyRound className="size-4" />}>Verify OTP</Button>
        </div>)
      case 'otp_verified': return <Button onClick={() => setDialog('start')} icon={<PlayCircle className="size-4" />}>Start service</Button>
      case 'in_progress': return (
        <div className="space-y-3">
          <p className="flex items-center gap-2 text-sm"><Timer className="size-4 text-gold" />Started {fmtDateTime(b.startedAt)} · <span className="text-ivory">{elapsed(b.startedAt)}</span> on task</p>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => { setDone({ notes: '', expLabel: '', expAmount: '', evidence: '' }); setDoneErr(undefined); setDialog('complete') }} icon={<CheckCircle2 className="size-4" />}>{call ? 'Mark consultation as completed' : 'Mark service as completed'}</Button>
            {call && <Button variant="secondary" onClick={() => (window.location.href = tel(ben.phone))} icon={<Phone className="size-4" />}>Call again</Button>}
          </div>
        </div>)
      case 'awaiting_confirmation': return (
        <>
          <Notice tone="info" title={`Waiting for confirmation from ${ben.name}`}>You submitted the {call ? 'consultation' : 'service'} on {fmtDateTime(b.submittedAt)}. The booking completes once the member or the authorised beneficiary confirms in their portal.</Notice>
          <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-sage/50 p-3"><SimLabel>Prototype simulation</SimLabel><span className="text-[13px] text-sage-soft">Act as {ben.name}:</span>
            <Button size="sm" onClick={() => setDialog('confirm')} icon={<UserCheck className="size-4" />}>Confirm completion</Button>
            <Button size="sm" variant="danger" onClick={() => { setIssueReason(''); setIssueErr(undefined); setDialog('issue_sim') }}>Raise an issue</Button></div>
        </>)
      case 'on_hold': return (
        <>
          <Notice tone="bad" title="Member raised an issue">“{b.issue}” — resume the service to resolve it, then submit for confirmation again.</Notice>
          <Button className="mt-3" onClick={() => setDialog('resume')} icon={<RotateCcw className="size-4" />}>Resume service</Button>
        </>)
      case 'completed': return <Notice tone="ok" title="Booking completed">Confirmed by the member on {fmtDateTime(b.confirmedAt)}. It now appears in your service history.</Notice>
      case 'cancelled': return <Notice tone="warn" title="Booking cancelled">{b.events.find(e => e.key === 'cancelled')?.note ?? 'No further action needed.'}</Notice>
      case 'rejected': return <Notice tone="bad" title="Rejected by Admin">This booking won’t go ahead. No action needed.</Notice>
    }
  })()

  return (
    <div>
      <PageHeader back={{ to: '/pe/bookings', label: 'My bookings' }} eyebrow={`${b.id} · ${b.serviceType}`} title={b.serviceName}
        subtitle={<span className="flex flex-wrap items-center gap-2"><StatusPill s={b.status} /><Badge tone="neutral" dot={false}>{call ? 'Phone consultation' : 'In-person visit'}</Badge><span className="text-sm">{fmtDate(b.date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })} · {fmtTime(b.start)} – {fmtTime(b.end)}</span></span>}
        actions={<Button variant="secondary" size="sm" icon={<Flag className="size-4" />} onClick={() => setDialog('issue')}>Report issue / request change</Button>} />

      <Card className={cx('mb-5 p-5', !['completed', 'cancelled', 'rejected'].includes(b.status) && 'border-gold/40')}>
        <p className="mb-3 text-[12px] uppercase tracking-wider text-dim">Next step</p>
        {step}
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <Card className="p-5">
            <SectionHeading title="Service" />
            <p className="mb-3 text-sm text-mute">{b.description}</p>
            <KV items={[
              ['Service type', b.serviceType], ['Booking date', fmtDate(b.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })],
              ['Time', `${fmtTime(b.start)} – ${fmtTime(b.end)}`], ['Estimated duration', `${Math.floor(mins / 60) ? `${Math.floor(mins / 60)} h ` : ''}${mins % 60 ? `${mins % 60} min` : ''}`],
              ['Location', b.location], ['Address', call ? b.address : <a className="link" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(b.address)}`} target="_blank" rel="noreferrer">{b.address}</a>],
              ['Booking created', fmtDateTime(b.createdAt)],
            ]} />
            <div className="mt-4 rounded-xl bg-bg2 p-4 text-sm"><p className="mb-1 text-[12px] uppercase tracking-wider text-dim">Instructions</p>{b.instructions}{ben.notes && <p className="mt-2 text-mute">Beneficiary note: {ben.notes}</p>}</div>
            <div className="mt-4"><p className="mb-2 text-[12px] uppercase tracking-wider text-dim">Required documents</p>
              {b.documents.length ? <ul className="space-y-1.5 text-sm">{b.documents.map(d => <li key={d} className="flex items-center gap-2"><FileText className="size-4 text-gold" aria-hidden />{d}</li>)}</ul> : <p className="text-sm text-dim">None for this booking.</p>}
            </div>
          </Card>

          {b.completion && (
            <Card className="p-5">
              <SectionHeading title="Completion details" />
              <KV items={[
                ['Service started', fmtDateTime(b.startedAt)], ['Service completed', fmtDateTime(b.submittedAt)], ['Notes', b.completion.notes],
                ...(b.completion.expense ? [['Expense', `${b.completion.expense.label} · ${inr(b.completion.expense.amount)}`] as [string, string]] : []),
                ...(b.completion.evidence ? [['Evidence', b.completion.evidence] as [string, string]] : []),
                ['Confirmation', b.confirmedAt ? `Confirmed ${fmtDateTime(b.confirmedAt)}` : b.status === 'on_hold' ? 'Issue raised' : 'Pending'],
              ]} />
            </Card>
          )}

          <Card className="p-5">
            <SectionHeading title="Payment" sub="View only — billing and collection are handled by Finance." />
            <KV items={[['Service amount', inr(b.payment.total)], ['Covered by membership', inr(b.payment.covered)], ['Additional payable', inr(payable(b))], ['Paid by member', inr(b.payment.paid)], ['Outstanding', <span className={outstanding(b) ? 'text-bad' : ''}>{inr(outstanding(b))}</span>], ['Payment status', <PayPill s={b.payment.status} />], ['Method', b.payment.method ?? '—']]} />
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <SectionHeading title="Member" action={<Link to={`/pe/members/${member.id}`} className="text-sm text-gold-soft hover:text-ivory">Profile</Link>} />
            <KV items={[['Name', member.name], ['Member ID', member.memberNo], ['Plan', member.plan], ['Contact', member.phone]]} />
            <Button className="mt-3 w-full" size="sm" variant="secondary" icon={<Phone className="size-4" />} onClick={() => (window.location.href = tel(member.phone))}>Call member</Button>
          </Card>
          <Card className="p-5">
            <SectionHeading title="Beneficiary" sub="The person receiving the service" />
            <KV items={[['Name', ben.name], ['Relationship', ben.relationship], ['Contact', ben.phone], ...(ben.scope ? [['Delegated scope', ben.scope] as [string, string]] : [])]} />
            {ben.name !== member.name && <Button className="mt-3 w-full" size="sm" variant="secondary" icon={<Phone className="size-4" />} onClick={() => (window.location.href = tel(ben.phone))}>Call {ben.name.split(' ')[0]}</Button>}
          </Card>
          <Card className="p-5">
            <SectionHeading title="Assignment" />
            <KV items={[['Assigned PE', b.status === 'pending_approval' || b.status === 'rejected' ? 'Not yet assigned' : state.profile.name], ['Admin approval', b.status === 'pending_approval' ? 'Pending' : b.status === 'rejected' ? 'Rejected' : 'Approved'], ['Assigned on', fmtDateTime(b.assignedAt)], ['Supervisor', state.profile.supervisor]]} />
          </Card>
          <Card className="p-5">
            <SectionHeading title="Booking timeline" />
            <Timeline b={b} />
            <details className="mt-4 text-[13px]"><summary className="cursor-pointer text-gold-soft"><History className="mr-1 inline size-3.5" />Activity log ({b.events.length})</summary>
              <ul className="mt-2 space-y-1.5">{[...b.events].reverse().map((e, i) => <li key={i}><span className="text-dim">{fmtDateTime(e.at)}</span> — {EVENT_LABEL[e.key]} · {e.by}{e.note && <span className="text-mute"> · {e.note}</span>}</li>)}</ul>
            </details>
          </Card>
        </div>
      </div>

      {/* Workflow dialogs */}
      <ConfirmDialog open={dialog === 'journey'} onClose={close} title="Start journey?" confirmLabel="Start journey"
        onConfirm={() => run(actions.advance(b.id, 'on_the_way'), 'You’re on the way', `${member.name} has been notified.`)}>
        <KV items={[['Booking', b.id], ['Service location', b.location], ['Address', b.address], ['Scheduled', `${fmtTime(b.start)} today`]]} />
        <p className="mt-3">Confirm you’re leaving for this booking now. The member sees “On the way”.</p>
      </ConfirmDialog>
      <ConfirmDialog open={dialog === 'reached'} onClose={close} title="Mark as reached?" confirmLabel="I have reached"
        onConfirm={() => { if (run(actions.advance(b.id, 'reached'), 'Arrival recorded', `OTP sent to ${ben.name}.`)) nav(`/pe/bookings/${b.id}/otp`) }}>
        Confirm you’re at <span className="text-ivory">{b.location}</span>. A service OTP will be sent to <span className="text-ivory">{ben.name}</span>; you’ll need it to start.
      </ConfirmDialog>
      <Modal open={dialog === 'start'} onClose={close} title={call ? 'Start consultation?' : 'Start service?'} size="sm"
        footer={<><Button variant="secondary" onClick={close}>Go back</Button><Button disabled={call && !idCheck} onClick={() => run(actions.advance(b.id, 'in_progress'), call ? 'Consultation started' : 'Service started', 'Start time recorded.')}>{call ? 'Start consultation' : 'Start service'}</Button></>}>
        <KV items={[['Booking', b.id], ['Service', b.serviceName], ['Beneficiary', `${ben.name} (${ben.relationship.split(' · ')[0]})`]]} />
        {call && <div className="mt-4"><Checkbox checked={idCheck} onChange={setIdCheck} label="I confirmed the caller’s identity" description={`Speaking with ${ben.name} on ${ben.phone}.`} /></div>}
        <p className="mt-3 text-sm text-mute">The start time is recorded against the member’s executive hours.</p>
      </Modal>
      <Modal open={dialog === 'complete'} onClose={close} title={call ? 'Complete consultation' : 'Complete service'} description="Submits the work for confirmation by the member or authorised beneficiary."
        footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button onClick={() => {
          const amt = Number(done.expAmount)
          if (done.expLabel && !(amt > 0)) return setDoneErr('Enter a valid expense amount, or clear the expense.')
          const r = actions.advance(b.id, 'awaiting_confirmation', { notes: done.notes.trim(), evidence: done.evidence || undefined, expense: done.expLabel ? { label: done.expLabel.trim(), amount: amt } : undefined })
          if (!r.ok) return setDoneErr(r.error)
          run(r, 'Submitted for member confirmation', `${ben.name} will be asked to confirm.`)
        }}>Submit completion</Button></>}>
        <div className="space-y-4">
          <KV items={[['Booking', b.id], ['Member', member.name], ['Beneficiary', ben.name], ['Service', b.serviceName], ['Started', fmtDateTime(b.startedAt)], ['Completing at', fmtDateTime(new Date().toISOString())], ['Time on task', elapsed(b.startedAt)]]} />
          <Field label="Completion notes" required error={doneErr} htmlFor="cn"><Textarea id="cn" value={done.notes} onChange={e => setDone({ ...done, notes: e.target.value })} placeholder="What was done, outcome, follow-ups for the member" invalid={!!doneErr} /></Field>
          <div className="grid grid-cols-[1fr_120px] gap-2">
            <Field label="Expense (optional)" htmlFor="el"><Input id="el" value={done.expLabel} onChange={e => setDone({ ...done, expLabel: e.target.value })} placeholder="e.g. Parking" /></Field>
            <Field label="Amount ₹" htmlFor="ea"><Input id="ea" type="number" min={1} value={done.expAmount} onChange={e => setDone({ ...done, expAmount: e.target.value })} /></Field>
          </div>
          <Field label="Evidence (optional)" hint={done.evidence || 'Photo or PDF, e.g. receipt or handover sheet'} htmlFor="ev"><Input id="ev" type="file" accept="image/*,application/pdf" className="pt-2.5" onChange={e => setDone({ ...done, evidence: e.target.files?.[0]?.name ?? '' })} /></Field>
        </div>
      </Modal>
      <ConfirmDialog open={dialog === 'resume'} onClose={close} title="Resume service?" confirmLabel="Resume service" onConfirm={() => run(actions.advance(b.id, 'in_progress'), 'Service resumed')}>
        The booking returns to “In progress”. When the member’s issue is resolved, mark it completed again.
      </ConfirmDialog>
      <ConfirmDialog open={dialog === 'confirm'} onClose={close} title="Simulate member confirmation?" confirmLabel="Confirm as member"
        onConfirm={() => run(actions.memberConfirm(b.id), 'Member confirmation received', 'Booking completed and added to service history.')}>
        <SimLabel>Prototype</SimLabel> In the live product {ben.name} confirms from the member portal. This marks the booking <span className="text-ivory">Completed</span> everywhere.
      </ConfirmDialog>
      <Modal open={dialog === 'issue_sim'} onClose={close} title="Simulate member raising an issue" size="sm"
        footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button variant="danger" onClick={() => { const r = actions.memberRaiseIssue(b.id, issueReason); if (!r.ok) return setIssueErr(r.error); run(r, 'Member raised an issue', 'Booking put on hold.') }}>Raise issue</Button></>}>
        <Field label="What the member reports" error={issueErr} htmlFor="isr"><Textarea id="isr" value={issueReason} onChange={e => setIssueReason(e.target.value)} placeholder="e.g. Pharmacy order was incomplete" invalid={!!issueErr} /></Field>
      </Modal>
      <ConfirmDialog open={dialog === 'approve'} onClose={close} title="Simulate Admin approval?" confirmLabel="Approve & assign"
        onConfirm={() => run(actions.adminDecide(b.id, true), 'Booking approved and assigned to you')}>
        <SimLabel>Prototype</SimLabel> Admin approval happens in the Admin portal. This moves the booking to <span className="text-ivory">{STATUS_META.assigned.label}</span>.
      </ConfirmDialog>
      <ConfirmDialog open={dialog === 'reject'} onClose={close} title="Simulate Admin rejection?" confirmLabel="Reject booking" tone="danger"
        onConfirm={() => run(actions.adminDecide(b.id, false), 'Booking rejected by Admin')}>
        <SimLabel>Prototype</SimLabel> The booking will be marked rejected and won’t appear in your schedule.
      </ConfirmDialog>
      <IssueModal open={dialog === 'issue'} onClose={close} bookingId={b.id} />
    </div>
  )
}

// ---------- OTP ----------
export function PEOtp() {
  const { id } = useParams()
  const { state, actions } = usePE()
  const { toast } = useUI()
  const nav = useNavigate()
  const [code, setCode] = useState('')
  const [err, setErr] = useState<string>()
  const [success, setSuccess] = useState(false)
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t) }, [])
  const b = state.bookings.find(x => x.id === id)
  if (!b) return <EmptyState className="my-10" title="Booking not found" action={<Button to="/pe/bookings" variant="secondary">Back to bookings</Button>} />
  const { member, ben } = who(state, b)
  if (b.status !== 'reached' && !success) return (
    <div className="mx-auto max-w-lg">
      <PageHeader back={{ to: `/pe/bookings/${b.id}`, label: b.id }} title="OTP verification" />
      <Notice tone="warn" title="OTP isn’t available at this stage">{b.status === 'otp_verified' || ['in_progress', 'awaiting_confirmation', 'completed'].includes(b.status) ? 'The OTP for this booking has already been verified.' : 'Mark arrival at the service location first. The OTP can’t be skipped or verified early.'}</Notice>
      <Button className="mt-4" variant="secondary" to={`/pe/bookings/${b.id}`}>Back to booking</Button>
    </div>
  )
  const left = b.otp ? Math.max(0, OTP_TTL_MIN * 60 - Math.floor((Date.now() - new Date(b.otp.issuedAt).getTime()) / 1000)) : 0
  const verify = () => {
    if (code.length !== 6) return setErr('Enter the 6-digit OTP.')
    const r = actions.verifyOtp(b.id, code)
    if (!r.ok) { setErr(r.error); setCode(''); return }
    setErr(undefined); setSuccess(true)
  }
  return (
    <div className="mx-auto max-w-lg">
      <PageHeader back={{ to: `/pe/bookings/${b.id}`, label: b.id }} eyebrow="Arrival" title="Verify service OTP" subtitle={`Ask ${ben.name} for the code sent to their registered mobile.`} />
      <Card className="p-5 sm:p-6">
        <KV items={[['Booking ID', b.id], ['Member', member.name], ['Beneficiary', `${ben.name} · ${ben.relationship}`], ['Service', b.serviceName]]} />
        <form className="mt-5 space-y-4" onSubmit={e => { e.preventDefault(); verify() }}>
          <Field label="Service OTP" error={err} htmlFor="sotp"><OtpInput id="sotp" value={code} onChange={v => { setCode(v); setErr(undefined) }} invalid={!!err} /></Field>
          <p className={cx('flex items-center gap-1.5 text-[13px]', left ? 'text-mute' : 'text-bad')}><Clock className="size-4" />
            {left ? <>Code expires in {Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')} · {OTP_MAX_ATTEMPTS - (b.otp?.attempts ?? 0)} attempts left</> : 'Code expired — resend a new one.'}</p>
          <Button type="submit" className="w-full" icon={<ShieldCheck className="size-4" />} disabled={code.length !== 6}>Verify OTP</Button>
          <Button type="button" variant="ghost" className="w-full" onClick={() => { actions.resendOtp(b.id); setErr(undefined); setCode(''); toast({ tone: 'info', title: `New OTP sent to ${ben.name}`, body: 'The previous code no longer works.' }) }}>Resend OTP</Button>
        </form>
        <div className="mt-4 rounded-lg border border-dashed border-sage/50 bg-sage/5 px-3 py-2.5 text-[13px] text-sage-soft">
          <p className="flex flex-wrap items-center gap-2"><SimLabel>Prototype</SimLabel> No SMS is sent. The beneficiary’s code is <code className="font-mono text-ivory">{SERVICE_OTP}</code>.</p>
          <button className="mt-1.5 text-gold-soft underline-offset-2 hover:underline" onClick={() => { actions.expireOtp(b.id); toast({ tone: 'info', title: 'OTP expired (simulated)' }) }}>Simulate OTP expiry</button>
        </div>
        <p className="mt-4 flex gap-2 text-[12px] text-dim"><AlertTriangle className="size-4 shrink-0" />OTPs are single-use, valid for {OTP_TTL_MIN} minutes and tied to this booking. Never accept a code read out by anyone other than the authorised beneficiary.</p>
      </Card>
      <Modal open={success} onClose={() => nav(`/pe/bookings/${b.id}`, { replace: true })} title="OTP verified" size="sm"
        footer={<><Button variant="secondary" onClick={() => nav(`/pe/bookings/${b.id}`, { replace: true })}>Back to booking</Button><Button onClick={() => nav(`/pe/bookings/${b.id}?do=next`, { replace: true })} icon={<PlayCircle className="size-4" />}>Start service</Button></>}>
        <p className="flex items-center gap-2 text-ok"><CheckCircle2 className="size-5" />Identity confirmed for {ben.name}.</p>
        <p className="mt-2 text-sm text-mute">You can now start the service. The start time is recorded when you confirm.</p>
      </Modal>
    </div>
  )
}

// ---------- History ----------
export function PEHistory() {
  const { state } = usePE()
  const [sp, setSp] = useSearchParams()
  const tab = sp.get('tab') === 'cancelled' ? 'cancelled' : 'completed'
  const q = (sp.get('q') || '').toLowerCase()
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }) }
  const pool = state.bookings.filter(b => (tab === 'completed' ? b.status === 'completed' : ['cancelled', 'rejected'].includes(b.status)))
  const list = pool.filter(b => { const { member, ben } = who(state, b); return !q || [b.id, member.name, ben.name, b.serviceName].some(x => x.toLowerCase().includes(q)) }).sort((a, b) => -byTime(a, b))
  const last30 = state.bookings.filter(b => b.status === 'completed' && b.date >= toISODate(addDays(new Date(), -30)))
  const hrs = last30.reduce((a, b) => a + (b.startedAt && b.submittedAt ? (new Date(b.submittedAt).getTime() - new Date(b.startedAt).getTime()) / 3600000 : 0), 0)
  return (
    <div>
      <PageHeader eyebrow="History" title="Service history" subtitle={`${last30.length} services confirmed in the last 30 days · ${hrs.toFixed(1)} h on task`} />
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <Chips label="History type" value={tab} onChange={v => set('tab', v === 'completed' ? '' : v)} options={[{ value: 'completed', label: 'Completed', count: state.bookings.filter(b => b.status === 'completed').length }, { value: 'cancelled', label: 'Cancelled & rejected', count: state.bookings.filter(b => ['cancelled', 'rejected'].includes(b.status)).length }]} />
        <div className="relative sm:ml-auto sm:w-80"><Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-dim" aria-hidden /><Input aria-label="Search history" value={sp.get('q') || ''} onChange={e => set('q', e.target.value)} placeholder="Search booking, member, service" className="pl-10" /></div>
      </div>
      {list.length ? (
        <ul className="space-y-2">{list.map(b => (
          <li key={b.id}>
            <BookingRow b={b} />
            {b.completion && <p className="-mt-1 rounded-b-xl border-x border-b border-line px-4 pb-3 pt-2.5 text-[13px] text-mute">{b.completion.notes}</p>}
          </li>
        ))}</ul>
      ) : <EmptyState icon={<History className="size-7" />} title={q ? 'No matching services' : 'Nothing here yet'} body={q ? 'Try a different search.' : undefined} action={q ? <Button variant="secondary" onClick={() => set('q', '')}>Clear search</Button> : undefined} />}
    </div>
  )
}
