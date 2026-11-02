// Overview, supervisor dispatch (S25), corporate visitor concierge (S24) and request oversight.

import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, UserPlus } from 'lucide-react'
import { useApp } from '../../data/store'
import { unpaidBalance, STATUS_LABEL } from '../../data/selectors'
import { CITIES, cityName } from '../../data/config'
import { ALL_EXECUTIVES, staffExecName, ROLE_LABEL } from '../../data/opsSeed'
import type { CityId, JobStatus, VisitorRequest } from '../../data/types'
import { Badge, Button, Card, Checkbox, Field, Input, KV, Modal, Notice, Segmented, Select, StatusBadge, Textarea, useUI } from '../../components/ui'
import { Timeline } from '../RequestDetail'
import { cx, fmtDate, fmtDateTime, fmtTime, inr, toISODate, addDays } from '../../lib/format'
import { AdminHeader, DataTable, Guard, Kpi, useStaff } from './shared'

// Unified dispatch job: ops jobs + live member visits.
export interface DispatchJob { ref: string; member: string; service: string; city: CityId; date: string; start: string; end: string; peId?: string; status: JobStatus; priority: string; slaDue: string; exception?: string; live?: boolean }

export function useDispatchJobs(): DispatchJob[] {
  const { state } = useApp()
  return useMemo(() => {
    const live: DispatchJob[] = state.appointments.filter(a => a.kind === 'service' && ['confirmed', 'pending_approval'].includes(a.status) && a.city !== 'online').map(a => {
      const r = state.requests.find(x => x.id === a.requestId)
      const stage = a.visit?.stage
      return { ref: a.id, member: state.member.name, service: a.title, city: a.city as CityId, date: a.date, start: a.start, end: a.end, peId: a.peId, live: true,
        status: stage === 'in_progress' || stage === 'arrived' || stage === 'on_the_way' ? 'in_progress' : a.peId ? 'assigned' : 'unassigned', priority: r?.priority ?? 'standard', slaDue: r?.slaDue ?? `${a.date}T${a.start}` }
    })
    const ops: DispatchJob[] = state.ops.jobs.map(j => ({ ref: j.id, member: j.memberName, service: j.service, city: j.city, date: j.date, start: j.start, end: j.end, peId: j.peId, status: j.status, priority: j.priority, slaDue: j.slaDue, exception: j.exception }))
    return [...ops, ...live].sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`))
  }, [state.appointments, state.requests, state.ops.jobs, state.member.name])
}

export function AdminOverview() {
  const { state } = useApp()
  const { role, can } = useStaff()
  const jobs = useDispatchJobs()
  const today = toISODate(new Date())
  const unassigned = jobs.filter(j => j.status === 'unassigned').length
  const exceptions = jobs.filter(j => j.status === 'exception').length
  const atRisk = jobs.filter(j => !['completed'].includes(j.status) && new Date(j.slaDue).getTime() < Date.now() + 2 * 3600000).length
  const members = state.ops.members.length + 1
  const pendingCfg = state.ops.configChanges.filter(c => c.status === 'pending').length
  const outstanding = unpaidBalance(state) + state.ops.members.reduce((a, m) => a + m.unpaidINR, 0)
  const newEnq = state.ops.enquiries.filter(e => e.status === 'new').length
  const corp = state.ops.corporates.find(c => c.id === 'CORP-ACME')!
  return (
    <div>
      <AdminHeader title="Overview" sub={`${ROLE_LABEL[role]} · ${fmtDate(today, { weekday: 'long', day: 'numeric', month: 'long' })}`} />
      {role === 'corporate_admin' ? (
        <>
          <Notice className="mb-5" title="Sponsor view">You see aggregate utilisation and roster only — never members’ personal or sensitive records.</Notice>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Sponsored seats" value={`${corp.roster.filter(r => r.status !== 'removed').length} / ${corp.seats}`} />
            <Kpi label="Awaiting your approval" value={corp.roster.filter(r => r.status === 'pending_approval').length} tone="warn" />
            <Kpi label="Visitor requests" value={state.ops.visitors.filter(v => v.corporateId === corp.id).length} />
            <Kpi label="Contract ends" value={fmtDate(corp.contractEnd, { month: 'short', year: 'numeric' })} />
          </div>
          <div className="mt-6 flex gap-2"><Button to="/admin/corporates">Manage roster</Button><Button variant="secondary" to="/admin/visitors">Visitor concierge</Button></div>
        </>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Kpi label="Active members" value={members} sub="Demo dataset" />
            {can('dispatch') && <Kpi label="Unassigned jobs" value={unassigned} tone={unassigned ? 'warn' : undefined} sub="Today and upcoming" />}
            {can('dispatch') && <Kpi label="Exceptions" value={exceptions} tone={exceptions ? 'bad' : undefined} sub="OTP / no-show / delay" />}
            {can('dispatch') && <Kpi label="SLA at risk (2 h)" value={atRisk} tone={atRisk ? 'warn' : undefined} />}
            {can('payments') && <Kpi label="Outstanding receivables" value={inr(outstanding)} tone="gold" />}
            {can('plans') && <Kpi label="Config changes awaiting approval" value={pendingCfg} tone={pendingCfg ? 'warn' : undefined} />}
            {can('members') && <Kpi label="New invitation requests" value={newEnq} />}
            {can('audit') && <Kpi label="Audit events (all time)" value={state.ops.audit.length} />}
          </div>
          {can('dispatch') && (
            <Card className="mt-6 p-5">
              <div className="mb-3 flex items-center justify-between"><h2 className="text-[17px]">Needs attention</h2><Button size="sm" variant="secondary" to="/admin/dispatch">Open dispatch</Button></div>
              <ul className="divide-y divide-line text-sm">
                {jobs.filter(j => j.status === 'exception' || j.status === 'unassigned').slice(0, 6).map(j => (
                  <li key={j.ref} className="flex flex-wrap items-center gap-3 py-2.5">
                    {j.status === 'exception' ? <AlertTriangle className="size-4 text-bad" /> : <UserPlus className="size-4 text-warn" />}
                    <span className="min-w-0 flex-1">{j.service} — {j.member} <span className="text-dim">· {cityName(j.city)} · {fmtTime(j.start)}</span>{j.exception && <span className="block text-[12.5px] text-bad">{j.exception}</span>}</span>
                    <StatusBadge status={j.status === 'exception' ? 'escalated' : 'pending'} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </>
      )}
    </div>
  )
}

const JOB_TONE: Record<JobStatus, 'amber' | 'gold' | 'blue' | 'green' | 'red'> = { unassigned: 'amber', assigned: 'gold', in_progress: 'blue', completed: 'green', exception: 'red' }

export function Dispatch() {
  const { state, actions } = useApp()
  const { toast } = useUI()
  const jobs = useDispatchJobs()
  const [city, setCity] = useState<'all' | CityId>('all')
  const [status, setStatus] = useState<'all' | JobStatus>('all')
  const [assign, setAssign] = useState<DispatchJob>()
  const [resolve, setResolve] = useState<DispatchJob>()
  const [pe, setPe] = useState('')
  const [reason, setReason] = useState('')
  const [note, setNote] = useState('')
  const [err, setErr] = useState<string>()
  const list = jobs.filter(j => (city === 'all' || j.city === city) && (status === 'all' || j.status === status))
  const load = (id: string) => jobs.filter(j => j.peId === id && j.status !== 'completed').length
  const escalations = [
    ...state.supportCases.filter(c => ['open', 'in_review', 'escalated'].includes(c.status)).map(c => ({ id: c.id, label: c.subject, sub: `${c.type} · ${c.status.replace('_', ' ')} · due ${fmtDateTime(c.slaDue)}` })),
    ...state.appointments.flatMap(a => (a.visit?.events ?? []).filter(e => e.stage === 'escalation').map(e => ({ id: a.id, label: `Safety escalation — ${a.title}`, sub: e.note }))),
  ]
  const submitAssign = () => {
    const r = actions.assignJob(assign!.ref, pe, reason)
    if (!r.ok) return setErr(r.error)
    toast({ tone: 'ok', title: assign!.peId ? 'Job reassigned' : 'Job assigned', body: 'Logged with reason; member notified.' }); setAssign(undefined)
  }

  return (
    <Guard area="dispatch">
      <AdminHeader title="Supervisor dispatch" sub="Assign and rebalance work across cities. Every change records previous and new owner, reason and member notification." />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {(['unassigned', 'assigned', 'in_progress', 'exception', 'completed'] as JobStatus[]).map(s => <button key={s} onClick={() => setStatus(status === s ? 'all' : s)} className={cx('rounded-2xl border p-3 text-left transition-colors sm:p-4', status === s ? 'border-gold bg-gold/5' : 'border-line bg-surface hover:border-line2')}><p className="text-[12.5px] capitalize text-mute">{s.replace('_', ' ')}</p><p className="serif text-3xl">{jobs.filter(j => j.status === s).length}</p></button>)}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="-mx-4 max-w-[100vw] overflow-x-auto px-4 sm:mx-0 sm:px-0"><Segmented label="City" value={city} onChange={setCity} options={[{ value: 'all', label: 'All' }, ...CITIES.map(c => ({ value: c.id, label: c.name }))]} /></div>
        {status !== 'all' && <Button size="sm" variant="ghost" onClick={() => setStatus('all')}>Clear status filter</Button>}
      </div>
      <div className="grid gap-5 2xl:grid-cols-[1fr_340px]">
        <DataTable rows={list} rowKey={j => j.ref} empty="No jobs match these filters."
          cols={[
            { h: 'When', c: j => <span className="whitespace-nowrap">{j.date === toISODate(new Date()) ? 'Today' : fmtDate(j.date, { day: 'numeric', month: 'short' })} {fmtTime(j.start)}</span> },
            { h: 'Job', c: j => <span>{j.service}<span className="block text-[12px] text-dim">{j.member} · {j.ref}{j.live ? ' · live member' : ''}</span>{j.exception && <span className="block text-[12px] text-bad">{j.exception}</span>}</span> },
            { h: 'City', c: j => cityName(j.city) },
            { h: 'Executive', c: j => staffExecName(j.peId) ?? <span className="text-warn">Unassigned</span> },
            { h: 'Status', c: j => <Badge tone={JOB_TONE[j.status]}>{j.status.replace('_', ' ')}{j.priority !== 'standard' ? ` · ${j.priority}` : ''}</Badge> },
            { h: 'SLA', c: j => <span className={cx('whitespace-nowrap', new Date(j.slaDue).getTime() < Date.now() && j.status !== 'completed' && 'text-bad')}>{fmtDate(j.slaDue.slice(0, 10), { day: 'numeric', month: 'short' })} {fmtTime(new Date(j.slaDue).toTimeString().slice(0, 5))}</span> },
            { h: '', cls: 'text-right', c: j => j.status === 'completed' ? null : (
              <span className="inline-flex gap-1.5">
                {j.status === 'exception' && <Button size="sm" variant="secondary" onClick={() => { setResolve(j); setNote(''); setErr(undefined) }}>Resolve</Button>}
                <Button size="sm" variant={j.peId ? 'ghost' : 'primary'} onClick={() => { setAssign(j); setPe(''); setReason(''); setErr(undefined) }}>{j.peId ? 'Reassign' : 'Assign'}</Button>
              </span>) },
          ]} />
        <div className="grid gap-5 md:grid-cols-2 2xl:grid-cols-1 2xl:content-start">
          <Card className="p-5">
            <h2 className="mb-3 text-[15px]">Executive availability</h2>
            <ul className="space-y-3">
              {ALL_EXECUTIVES.filter(e => city === 'all' || e.city === city).map(e => (
                <li key={e.id} className="flex items-center gap-3 text-sm">
                  <span className="min-w-0 flex-1"><span className="block truncate">{e.name}</span><span className="text-[12px] text-dim">{cityName(e.city)} · {load(e.id)} / {e.maxVisitsPerDay} jobs</span></span>
                  <Select aria-label={`Status for ${e.name}`} value={state.ops.execStatus[e.id] ?? 'available'} onChange={ev => { const r = actions.setExecStatus(e.id, ev.target.value as 'available'); if (!r.ok) toast({ tone: 'bad', title: r.error }) }} className="h-8 w-32 text-[12.5px]">
                    <option value="available">Available</option><option value="on_leave">On leave</option><option value="off_shift">Off shift</option>
                  </Select>
                </li>
              ))}
            </ul>
          </Card>
          <Card className="p-5">
            <h2 className="mb-3 text-[15px]">Escalations</h2>
            {escalations.length ? <ul className="space-y-2.5 text-sm">{escalations.map((x, i) => <li key={i}><span className="text-ivory">{x.label}</span> <span className="text-[12px] text-dim">({x.id})</span><span className="block text-[12px] text-dim">{x.sub}</span></li>)}</ul> : <p className="text-sm text-dim">No open escalations.</p>}
          </Card>
        </div>
      </div>

      <Modal open={!!assign} onClose={() => setAssign(undefined)} title={assign?.peId ? 'Reassign job' : 'Assign job'} description={assign && `${assign.service} · ${assign.member} · ${cityName(assign.city)} · ${fmtTime(assign.start)}`}
        footer={<><Button variant="secondary" onClick={() => setAssign(undefined)}>Cancel</Button><Button onClick={submitAssign} disabled={!pe}>Confirm</Button></>}>
        {assign && (
          <div className="space-y-4">
            {assign.peId && <p className="text-sm text-mute">Current owner: <span className="text-ivory">{staffExecName(assign.peId)}</span></p>}
            <div className="space-y-2" role="radiogroup" aria-label="Executive">
              {ALL_EXECUTIVES.filter(e => e.city === assign.city && e.id !== assign.peId).map(e => {
                const st = state.ops.execStatus[e.id] ?? 'available'
                const busy = load(e.id) >= e.maxVisitsPerDay
                return (
                  <button key={e.id} type="button" role="radio" aria-checked={pe === e.id} disabled={st !== 'available'} onClick={() => setPe(e.id)}
                    className={cx('flex w-full items-center justify-between rounded-xl border p-3 text-left text-sm disabled:opacity-40', pe === e.id ? 'border-gold bg-gold/10' : 'border-line hover:border-line2')}>
                    <span>{e.name}<span className="block text-[12px] text-dim">{e.skills.slice(0, 3).join(' · ')}</span></span>
                    <span className="text-right text-[12px] text-dim">{st !== 'available' ? st.replace('_', ' ') : `${load(e.id)} / ${e.maxVisitsPerDay} jobs`}{busy && st === 'available' && <span className="block text-warn">at capacity — overtime</span>}</span>
                  </button>
                )
              })}
            </div>
            <Field label="Reason (shared with member)" required htmlFor="dr"><Select id="dr" value={reason} onChange={e => setReason(e.target.value)}><option value="">Select</option>{['Workload balancing', 'Executive on leave', 'Skill match', 'Member preference', 'Travel distance', 'Exception recovery'].map(x => <option key={x}>{x}</option>)}</Select></Field>
            {err && <Notice tone="bad">{err}</Notice>}
          </div>
        )}
      </Modal>
      <Modal open={!!resolve} onClose={() => setResolve(undefined)} title="Resolve exception" description={resolve?.exception} size="sm"
        footer={<><Button variant="secondary" onClick={() => setResolve(undefined)}>Cancel</Button><Button onClick={() => { const r = actions.resolveException(resolve!.ref, note); if (!r.ok) return setErr(r.error); toast({ tone: 'ok', title: 'Exception resolved' }); setResolve(undefined) }}>Resolve</Button></>}>
        <Field label="Resolution" htmlFor="rn" error={err}><Textarea id="rn" value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. Reached delegate Arjun; OTP verified by phone with supervisor override (dual control)" /></Field>
      </Modal>
    </Guard>
  )
}

const VISITOR_TONE: Record<VisitorRequest['status'], 'amber' | 'green' | 'blue' | 'neutral' | 'red'> = { awaiting_budget_approval: 'amber', confirmed: 'green', in_progress: 'blue', completed: 'neutral', declined: 'red' }

export function Visitors() {
  const { state, actions } = useApp()
  const { toast } = useUI()
  const { role } = useStaff()
  const [open, setOpen] = useState<VisitorRequest>()
  const [create, setCreate] = useState(false)
  const corpId = 'CORP-ACME'
  const list = state.ops.visitors.filter(v => role !== 'corporate_admin' || v.corporateId === corpId)
  const current = open && state.ops.visitors.find(v => v.id === open.id)
  const run = (r: { ok: boolean; error?: string }, t: string) => toast(r.ok ? { tone: 'ok', title: t } : { tone: 'bad', title: r.error! })
  return (
    <Guard area="visitors">
      <AdminHeader title="Corporate visitor concierge" sub="Week-long dedicated or fractional executive support for visiting leaders, at sponsor-approved rates — tracked separately from member bundles."
        actions={(role === 'corporate_admin' || role === 'super_admin') && <Button onClick={() => setCreate(true)}>Register a visitor</Button>} />
      <DataTable rows={list} rowKey={v => v.id} onRow={v => setOpen(v)} empty="No visitor requests yet."
        cols={[
          { h: 'Visitor', c: v => <span>{v.visitorName}<span className="block text-[12px] text-dim">{v.role}, {v.company}</span></span> },
          { h: 'City & dates', c: v => <span>{cityName(v.city)}<span className="block text-[12px] text-dim">{fmtDate(v.from, { day: 'numeric', month: 'short' })} – {fmtDate(v.to, { day: 'numeric', month: 'short' })}</span></span> },
          { h: 'Engagement', c: v => `${v.engagement} · ${v.hours} h` },
          { h: 'Quote', c: v => <span>{inr(v.quoteINR)}<span className="block text-[12px] text-dim">budget {inr(v.budgetINR)}</span></span> },
          { h: 'Executive', c: v => staffExecName(v.assignedPe) ?? '—' },
          { h: 'Status', c: v => <Badge tone={VISITOR_TONE[v.status]}>{v.status.replace(/_/g, ' ')}</Badge> },
        ]} />
      {current && (
        <Modal open onClose={() => setOpen(undefined)} title={current.visitorName} description={`${current.id} · ${current.company}`} size="lg"
          footer={<>
            {current.status === 'awaiting_budget_approval' && (role === 'corporate_admin' || role === 'super_admin') && <><Button variant="danger" onClick={() => run(actions.decideVisitorBudget(current.id, false), 'Budget declined')}>Decline</Button><Button onClick={() => run(actions.decideVisitorBudget(current.id, true), 'Budget approved — executive assigned')}>Approve {inr(current.quoteINR)}</Button></>}
            {['confirmed', 'in_progress'].includes(current.status) && (role === 'ops_supervisor' || role === 'super_admin') && <Button onClick={() => run(actions.advanceVisitor(current.id), 'Status updated')}>{current.status === 'confirmed' ? 'Mark visitor arrived' : 'Mark visit completed'}</Button>}
          </>}>
          <div className="grid gap-6 md:grid-cols-2">
            <KV items={[['Visit purpose', current.purpose], ['Meetings', current.meetings], ['Service requirements', current.requirements], ['City', cityName(current.city)], ['Dates', `${fmtDate(current.from)} – ${fmtDate(current.to)}`], ['Engagement', `${current.engagement}, ${current.hours} h`], ['Confidential', current.confidentiality ? 'Yes — NDA executive' : 'No'], ['Quote (incl. GST)', inr(current.quoteINR)], ['Sponsor budget', inr(current.budgetINR)], ['Invoice entity', current.invoiceEntity], ['Coordinator', staffExecName(current.assignedPe) ?? 'To be assigned']]} />
            <div><h3 className="mb-3 text-[15px]">Coordination timeline</h3><Timeline events={current.timeline} /></div>
          </div>
          {current.quoteINR > current.budgetINR && <Notice tone="warn" className="mt-4">Quote exceeds the sponsor budget — approval confirms the higher amount.</Notice>}
        </Modal>
      )}
      {create && <NewVisitor corporateId={corpId} onClose={() => setCreate(false)} />}
    </Guard>
  )
}

function NewVisitor({ corporateId, onClose }: { corporateId: string; onClose: () => void }) {
  const { actions } = useApp()
  const { toast } = useUI()
  const [f, setF] = useState({ visitorName: '', company: '', role: '', city: 'bengaluru' as CityId, from: toISODate(addDays(new Date(), 7)), to: toISODate(addDays(new Date(), 11)), engagement: 'dedicated' as 'dedicated' | 'fractional', hours: 40, purpose: '', meetings: '', requirements: '', confidentiality: true, budgetINR: 80000, invoiceEntity: 'Acme Technologies Pvt Ltd' })
  const [err, setErr] = useState<string>()
  const quote = Math.round(f.hours * 1800 * 1.18)
  const submit = () => {
    const r = actions.createVisitorRequest({ ...f, corporateId })
    if (!r.ok) return setErr(r.error)
    toast({ tone: 'ok', title: 'Visitor registered', body: `${r.data} — awaiting budget approval` }); onClose()
  }
  return (
    <Modal open onClose={onClose} title="Register a visiting executive" size="lg" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>Submit request</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Visitor name" required htmlFor="vn"><Input id="vn" value={f.visitorName} onChange={e => setF({ ...f, visitorName: e.target.value })} /></Field>
        <Field label="Role / title" htmlFor="vr"><Input id="vr" value={f.role} onChange={e => setF({ ...f, role: e.target.value })} /></Field>
        <Field label="Company" required htmlFor="vc"><Input id="vc" value={f.company} onChange={e => setF({ ...f, company: e.target.value })} /></Field>
        <Field label="City" htmlFor="vcity"><Select id="vcity" value={f.city} onChange={e => setF({ ...f, city: e.target.value as CityId })}>{CITIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="From" htmlFor="vf"><Input id="vf" type="date" value={f.from} onChange={e => setF({ ...f, from: e.target.value })} /></Field>
        <Field label="To" htmlFor="vt"><Input id="vt" type="date" value={f.to} onChange={e => setF({ ...f, to: e.target.value })} /></Field>
        <Field label="Engagement" htmlFor="ve"><Select id="ve" value={f.engagement} onChange={e => setF({ ...f, engagement: e.target.value as 'dedicated' })}><option value="dedicated">Dedicated executive</option><option value="fractional">Fractional (shared)</option></Select></Field>
        <Field label="Hours" htmlFor="vh" hint={`Quote ≈ ${inr(quote)} incl. GST at ₹1,800/h sponsor rate`}><Input id="vh" type="number" min={4} value={f.hours} onChange={e => setF({ ...f, hours: Number(e.target.value) })} /></Field>
        <Field className="sm:col-span-2" label="Visit purpose" required htmlFor="vp"><Input id="vp" value={f.purpose} onChange={e => setF({ ...f, purpose: e.target.value })} /></Field>
        <Field label="Meeting information" htmlFor="vm"><Textarea id="vm" value={f.meetings} onChange={e => setF({ ...f, meetings: e.target.value })} className="min-h-16" /></Field>
        <Field label="Service requirements & skills" htmlFor="vq"><Textarea id="vq" value={f.requirements} onChange={e => setF({ ...f, requirements: e.target.value })} className="min-h-16" /></Field>
        <Field label="Approved budget (₹)" htmlFor="vb"><Input id="vb" type="number" value={f.budgetINR} onChange={e => setF({ ...f, budgetINR: Number(e.target.value) })} /></Field>
        <Field label="Invoice entity" htmlFor="vi"><Input id="vi" value={f.invoiceEntity} onChange={e => setF({ ...f, invoiceEntity: e.target.value })} /></Field>
        <div className="sm:col-span-2"><Checkbox checked={f.confidentiality} onChange={v => setF({ ...f, confidentiality: v })} label="Confidential visit — assign an executive under NDA" /></div>
      </div>
      {err && <Notice tone="bad" className="mt-4">{err}</Notice>}
    </Modal>
  )
}

export function AdminRequests() {
  const { state } = useApp()
  const [q, setQ] = useState('')
  const [st, setSt] = useState('all')
  const [open, setOpen] = useState<string>()
  const rows = state.requests.filter(r => (st === 'all' || r.status === st) && (!q || `${r.id} ${r.title}`.toLowerCase().includes(q.toLowerCase())))
  const r = state.requests.find(x => x.id === open)
  return (
    <Guard area="requests">
      <AdminHeader title="Service requests" sub="All member requests with owner, SLA and status. Opening a request here is read-only and logged." />
      <div className="mb-4 flex flex-wrap gap-3">
        <Input aria-label="Search requests" placeholder="Search ID or service" value={q} onChange={e => setQ(e.target.value)} className="max-w-xs" />
        <Select aria-label="Status" value={st} onChange={e => setSt(e.target.value)} className="w-48"><option value="all">All statuses</option>{Object.entries(STATUS_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
      </div>
      <DataTable rows={rows} rowKey={x => x.id} onRow={x => setOpen(x.id)}
        cols={[
          { h: 'Request', c: x => <span>{x.title}<span className="block text-[12px] text-dim">{x.id} · {state.membership.memberNo}</span></span> },
          { h: 'City', c: x => cityName(x.city) },
          { h: 'Owner', c: x => staffExecName(x.assignedTo) ?? x.assignedTo },
          { h: 'Status', c: x => <StatusBadge status={x.status} /> },
          { h: 'SLA', c: x => x.slaDue ? fmtDateTime(x.slaDue) : '—' },
        ]} />
      {r && (
        <Modal open onClose={() => setOpen(undefined)} title={r.title} description={`${r.id} · ${STATUS_LABEL[r.status]}`} size="lg">
          <div className="grid gap-6 md:grid-cols-2">
            <KV items={[['Member', `${state.member.name} (${state.membership.memberNo})`], ['Beneficiary', state.beneficiaries.find(b => b.id === r.beneficiaryId)?.relationship], ['Owner', staffExecName(r.assignedTo) ?? r.assignedTo], ['Funding', r.funding], ['Quote', r.quote ? inr(r.quote.total) : '—'], ['Created', fmtDateTime(r.createdAt)]]} />
            <div><h3 className="mb-3 text-[15px]">Timeline</h3><Timeline events={r.timeline} /></div>
          </div>
          <p className="mt-4 flex items-center gap-1.5 text-[12px] text-dim"><CheckCircle2 className="size-3.5" />Beneficiary name and address are hidden in the ops view; open the member record if your role permits.</p>
        </Modal>
      )}
    </Guard>
  )
}

