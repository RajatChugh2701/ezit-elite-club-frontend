// Personal Executive mobile-first app (PRD S14). Jobs come from the same appointments the member sees,
// so check-in, OTP and completion update the member's request, visit tracking and hour ledger.

import { useState } from 'react'
import { Link, Navigate, NavLink, Outlet, useNavigate, useParams } from 'react-router-dom'
import { CalendarDays, Camera, CheckCircle2, ChevronRight, ClipboardList, FileText, KeyRound, LogOut, MapPin, Navigation, Pause, Phone, Play, Receipt, StickyNote, UserRound } from 'lucide-react'
import { useApp } from '../../data/store'
import { apptStart } from '../../data/selectors'
import { cityName, execById, serviceById } from '../../data/config'
import type { Appointment } from '../../data/types'
import { Avatar, Badge, Button, Card, DevOtpHint, EmptyState, Field, Input, OtpInput, SimLabel, StatusBadge, Textarea, useUI } from '../../components/ui'
import { Logo, ThemeToggle } from '../../components/Layout'
import { cx, fmtDate, fmtDateTime, fmtTime, inr, toISODate } from '../../lib/format'

const STAGE_LABEL = { scheduled: 'Scheduled', on_the_way: 'On the way', arrived: 'Arrived', in_progress: 'In progress', completed: 'Completed' }

export function PELayout() {
  const { state, actions } = useApp()
  const nav = useNavigate()
  if (state.session.portal !== 'pe') return <Navigate to="/login" replace />
  const me = execById(state.session.actorId)!
  return (
    <div className="mx-auto min-h-dvh max-w-md border-x border-line bg-bg">
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-bg/90 px-4 py-3 backdrop-blur">
        <Logo compact />
        <span className="ml-auto" />
        <ThemeToggle />
        <button aria-label="Log out" className="grid size-9 place-items-center rounded-full text-mute hover:bg-raised" onClick={() => { actions.logout(); nav('/login') }}><LogOut className="size-5" /></button>
      </header>
      <div className="flex items-center gap-3 border-b border-line px-4 py-4">
        <Avatar name={me.name} src={me.photo} size={44} />
        <div><p className="font-medium">{me.name}</p><p className="text-[12.5px] text-dim">{me.role} · {cityName(me.city)}</p></div>
        <SimLabel className="ml-auto">PE app</SimLabel>
      </div>
      <main className="px-4 pb-28 pt-5"><Outlet /></main>
      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto max-w-md border-t border-line bg-bg/95 backdrop-blur" aria-label="PE navigation">
        <ul className="grid grid-cols-2">
          <li><NavLink end to="/pe" className={({ isActive }) => cx('flex flex-col items-center gap-1 py-3 text-[11px]', isActive ? 'text-gold' : 'text-mute')}><ClipboardList className="size-5" />Jobs</NavLink></li>
          <li><NavLink to="/pe/profile" className={({ isActive }) => cx('flex flex-col items-center gap-1 py-3 text-[11px]', isActive ? 'text-gold' : 'text-mute')}><UserRound className="size-5" />Profile</NavLink></li>
        </ul>
      </nav>
    </div>
  )
}

const myJobs = (appts: Appointment[], peId: string) => appts.filter(a => a.peId === peId && a.kind === 'service' && a.status !== 'cancelled')

export function PEJobs() {
  const { state } = useApp()
  const jobs = myJobs(state.appointments, state.session.actorId).sort((a, b) => apptStart(a).getTime() - apptStart(b).getTime())
  const today = toISODate(new Date())
  const groups = [
    ['Today & tomorrow', jobs.filter(j => j.status !== 'completed' && j.date <= toISODate(new Date(Date.now() + 86400000)))],
    ['Upcoming', jobs.filter(j => j.status !== 'completed' && j.date > toISODate(new Date(Date.now() + 86400000)))],
    ['Completed', jobs.filter(j => j.status === 'completed').reverse().slice(0, 5)],
  ] as const
  return (
    <div className="space-y-6">
      <h1 className="serif text-3xl">Your jobs</h1>
      {groups.map(([title, list]) => (
        <section key={title}>
          <h2 className="mb-2 text-[12px] uppercase tracking-wider text-dim">{title}</h2>
          {list.length === 0 ? <p className="rounded-xl border border-dashed border-line px-4 py-5 text-sm text-dim">Nothing here.</p> : (
            <ul className="space-y-2">
              {list.map(j => {
                const ben = state.beneficiaries.find(b => b.id === j.beneficiaryId)
                return (
                  <li key={j.id}><Link to={`/pe/job/${j.id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-4 active:bg-raised">
                    <div className="grid w-12 shrink-0 place-items-center rounded-lg bg-raised py-1.5 text-center"><span className="text-[10px] uppercase text-mute">{j.date === today ? 'Today' : apptStart(j).toLocaleDateString('en-IN', { month: 'short' })}</span><span className="serif text-lg leading-none">{j.date === today ? fmtTime(j.start).replace(/ ?[ap]m/i, '') : apptStart(j).getDate()}</span></div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{j.title}</p>
                      <p className="truncate text-[12.5px] text-mute">{ben?.name} · {fmtTime(j.start)}–{fmtTime(j.end)}</p>
                      <p className="truncate text-[12px] text-dim">{j.address}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1"><Badge tone={j.visit?.stage === 'in_progress' ? 'blue' : j.status === 'completed' ? 'green' : 'gold'}>{j.visit ? STAGE_LABEL[j.visit.stage] : 'Confirmed'}</Badge><ChevronRight className="size-4 text-dim" /></div>
                  </Link></li>
                )
              })}
            </ul>
          )}
        </section>
      ))}
      <p className="text-[12px] text-dim">Only jobs assigned to you are shown. Member information is limited to what each job needs.</p>
    </div>
  )
}

export function PEJob() {
  const { id } = useParams()
  const { state, actions } = useApp()
  const { toast } = useUI()
  const [otp, setOtp] = useState('')
  const [otpErr, setOtpErr] = useState<string>()
  const [note, setNote] = useState('')
  const [file, setFile] = useState<string>()
  const [exp, setExp] = useState({ label: '', amount: '' })
  const a = state.appointments.find(x => x.id === id)
  if (!a || a.peId !== state.session.actorId) return <EmptyState className="my-10" title="Job not available" body="This job isn’t assigned to you." action={<Button to="/pe" variant="secondary">Back to jobs</Button>} />
  const r = state.requests.find(x => x.id === a.requestId)
  const ben = state.beneficiaries.find(b => b.id === a.beneficiaryId)
  const v = a.visit
  const docs = state.documents.filter(d => d.shares.some(s => s.recipientId === a.peId && !s.revokedAt && new Date(s.expiresAt) > new Date() && (!s.requestId || s.requestId === a.requestId)))
  const run = (res: { ok: boolean; error?: string }, msg: string) => { toast(res.ok ? { tone: 'ok', title: msg } : { tone: 'bad', title: res.error! }); return res.ok }
  const verify = (stage: 'start' | 'complete') => {
    setOtpErr(undefined)
    const res = actions.advanceVisit(a.id, stage, { otp })
    if (!res.ok) return setOtpErr(res.error)
    setOtp(''); toast({ tone: 'ok', title: stage === 'start' ? 'Visit started — timer running' : 'Visit completed' })
  }
  const minutes = v?.events.find(e => e.stage === 'in_progress') ? Math.round((Date.now() - new Date(v.events.find(e => e.stage === 'in_progress')!.at).getTime()) / 60000) : 0

  return (
    <div className="space-y-4">
      <Link to="/pe" className="text-sm text-mute">← Jobs</Link>
      <div>
        <div className="flex items-start justify-between gap-2"><h1 className="serif text-2xl leading-tight">{a.title}</h1>{v && <StatusBadge status={v.stage === 'completed' ? 'completed' : v.stage === 'in_progress' ? 'in_progress' : 'scheduled'} />}</div>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-mute"><CalendarDays className="size-4" />{fmtDate(a.date, { weekday: 'short', day: 'numeric', month: 'short' })} · {fmtTime(a.start)}–{fmtTime(a.end)}</p>
        {r && <p className="text-[12.5px] text-dim">{r.id} · {serviceById(a.serviceId)?.name}{r.priority !== 'standard' ? ` · ${r.priority}` : ''}</p>}
      </div>

      <Card className="p-4">
        <p className="mb-2 text-[12px] uppercase tracking-wider text-dim">Member & beneficiary</p>
        <p className="font-medium">{ben?.name} <span className="text-sm font-normal text-mute">({ben?.relationship} of {state.member.name})</span></p>
        <p className="text-[13px] text-mute">On-site contact: {r?.contactName ?? ben?.name}</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <Button size="sm" variant="secondary" icon={<Phone className="size-4" />} onClick={() => toast({ tone: 'info', title: 'Masked call (simulated)', body: 'Numbers are hidden from both sides.' })}>Call contact</Button>
          <Button size="sm" variant="secondary" icon={<Navigation className="size-4" />} onClick={() => toast({ tone: 'info', title: 'Opening navigation (simulated)', body: a.address })}>Navigate</Button>
        </div>
        <p className="mt-3 flex gap-1.5 text-[13px]"><MapPin className="mt-0.5 size-4 shrink-0 text-gold" />{a.address}{r?.locationNotes ? ` · ${r.locationNotes}` : ''}</p>
      </Card>

      {r?.instructions && <Card className="p-4"><p className="mb-1 text-[12px] uppercase tracking-wider text-dim">Instructions</p><p className="text-sm">{r.instructions}</p>{ben?.notes && <p className="mt-2 text-[13px] text-mute">Note: {ben.notes}</p>}</Card>}

      <Card className="p-4">
        <p className="mb-2 text-[12px] uppercase tracking-wider text-dim">Permitted documents</p>
        {docs.length ? <ul className="space-y-1.5 text-sm">{docs.map(d => <li key={d.id} className="flex items-center gap-2"><FileText className="size-4 text-gold" />{d.name}<span className="ml-auto text-[11px] text-dim">view only</span></li>)}</ul> : <p className="text-sm text-dim">No documents shared for this job.</p>}
      </Card>

      {v && v.stage !== 'completed' && (
        <Card className="border-gold/40 p-4">
          <p className="mb-3 text-[12px] uppercase tracking-wider text-dim">Visit · {STAGE_LABEL[v.stage]}{v.paused ? ' (paused)' : ''}</p>
          {v.stage === 'scheduled' && <Button className="w-full" icon={<Navigation className="size-4" />} onClick={() => run(actions.advanceVisit(a.id, 'on_the_way'), 'Member notified you’re on the way')}>Start travel</Button>}
          {v.stage === 'on_the_way' && <div className="grid grid-cols-2 gap-2"><Button variant="secondary" onClick={() => run(actions.advanceVisit(a.id, 'delay'), 'Delay shared with member')}>Report delay</Button><Button onClick={() => run(actions.advanceVisit(a.id, 'arrived'), 'Checked in')}>Check in — arrived</Button></div>}
          {(v.stage === 'arrived' || v.stage === 'in_progress') && (
            <div className="space-y-3">
              {v.stage === 'in_progress' && <p className="text-sm text-mute">Time on task: <span className="text-ivory">{Math.floor(minutes / 60)} h {minutes % 60} min</span></p>}
              {v.stage === 'in_progress' && <Button variant="secondary" className="w-full" icon={v.paused ? <Play className="size-4" /> : <Pause className="size-4" />} onClick={() => run(actions.peTogglePause(a.id), v.paused ? 'Resumed' : 'Paused')}>{v.paused ? 'Resume' : 'Pause'}</Button>}
              <Field label={v.stage === 'arrived' ? 'Start OTP from member or delegate' : 'End OTP from member or delegate'} error={otpErr} htmlFor="peotp"><OtpInput id="peotp" value={otp} onChange={setOtp} invalid={!!otpErr} /></Field>
              <DevOtpHint />
              <Button className="w-full" icon={<KeyRound className="size-4" />} disabled={otp.length !== 6 || v.paused} onClick={() => verify(v.stage === 'arrived' ? 'start' : 'complete')}>{v.stage === 'arrived' ? 'Verify & start visit' : 'Verify & complete visit'}</Button>
              <p className="text-[12px] text-dim">OTPs are single-use, short-lived and tied to this job and stage. Supervisor override needs a reason and second approver.</p>
            </div>
          )}
        </Card>
      )}
      {v?.stage === 'completed' && <Card className="p-4"><p className="flex items-center gap-2 text-ok"><CheckCircle2 className="size-5" />Completed — time settled to the member’s ledger.</p></Card>}

      {v && v.stage !== 'scheduled' && (
        <Card className="p-4">
          <p className="mb-2 flex items-center gap-2 text-[12px] uppercase tracking-wider text-dim"><StickyNote className="size-4" />Notes & attachments</p>
          <ul className="mb-3 space-y-2 text-sm">{(v.peNotes ?? []).map(n => <li key={n.id} className="rounded-lg bg-bg2 px-3 py-2">{n.text}{n.attachment && <span className="block text-[12px] text-gold">📎 {n.attachment}</span>}<span className="block text-[11px] text-dim">{fmtDateTime(n.at)}</span></li>)}</ul>
          <Textarea aria-label="Work note" value={note} onChange={e => setNote(e.target.value)} placeholder="What was done, observations for the member…" className="min-h-16" />
          <div className="mt-2 flex items-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[13px] text-mute"><Camera className="size-4" />{file ? 'Change' : 'Photo / file'}<input type="file" className="sr-only" accept="image/*,application/pdf" onChange={e => setFile(e.target.files?.[0]?.name)} /></label>
            {file && <span className="truncate text-[12px] text-dim">{file}</span>}
            <Button size="sm" className="ml-auto" onClick={() => { if (run(actions.peAddNote(a.id, note, file), 'Note saved')) { setNote(''); setFile(undefined) } }}>Save</Button>
          </div>
          <p className="mt-4 mb-2 flex items-center gap-2 text-[12px] uppercase tracking-wider text-dim"><Receipt className="size-4" />Expenses</p>
          <ul className="mb-2 space-y-1 text-sm">{(v.expenses ?? []).map(x => <li key={x.id} className="flex justify-between"><span>{x.label}</span><span>{inr(x.amount)}</span></li>)}</ul>
          <div className="grid grid-cols-[1fr_100px_auto] gap-2">
            <Input aria-label="Expense description" value={exp.label} onChange={e => setExp({ ...exp, label: e.target.value })} placeholder="e.g. Cab fare" className="h-9" />
            <Input aria-label="Amount" type="number" value={exp.amount} onChange={e => setExp({ ...exp, amount: e.target.value })} placeholder="₹" className="h-9" />
            <Button size="sm" variant="secondary" onClick={() => { if (run(actions.peAddExpense(a.id, exp.label, Number(exp.amount)), 'Expense added — member approval if beyond quote')) setExp({ label: '', amount: '' }) }}>Add</Button>
          </div>
        </Card>
      )}

      {v && <Card className="p-4"><p className="mb-2 text-[12px] uppercase tracking-wider text-dim">Visit log</p><ul className="space-y-1 text-[13px]">{[...v.events].reverse().map(e => <li key={e.id}><span className="text-dim">{fmtDateTime(e.at)}</span> — {e.note}</li>)}</ul></Card>}
    </div>
  )
}

export function PEProfile() {
  const { state } = useApp()
  const me = execById(state.session.actorId)!
  const done = myJobs(state.appointments, me.id).filter(a => a.status === 'completed').length
  return (
    <div className="space-y-4">
      <h1 className="serif text-3xl">Profile</h1>
      <Card className="p-4 text-sm">
        <p><span className="text-dim">Working hours:</span> {me.workingHours}</p>
        <p><span className="text-dim">Languages:</span> {me.languages.join(', ')}</p>
        <p><span className="text-dim">Skills:</span> {me.skills.join(', ')}</p>
        <p><span className="text-dim">Background check:</span> {me.bgCheck?.status} · {fmtDate(me.bgCheck?.date)}</p>
        <p><span className="text-dim">Jobs completed (demo):</span> {done}</p>
      </Card>
      <p className="text-[12px] text-dim">Leave and shift changes are managed by your city supervisor in the dispatch console.</p>
    </div>
  )
}
