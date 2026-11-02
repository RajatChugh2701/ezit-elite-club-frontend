// Enterprise administration (S26) and reporting & audit (S27).

import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useApp } from '../../data/store'
import { balance, invoiceTotals } from '../../data/selectors'
import { CANCELLATION_POLICY, CITIES, FAQ, PLANS, POLICY, SERVICES, categoryName, cityName, planByCode } from '../../data/config'
import { ALL_EXECUTIVES, ROLE_LABEL, staffExecName } from '../../data/opsSeed'
import type { ConfigChange, OpsMember, StaffRole } from '../../data/types'
import { Badge, Button, Card, Field, Input, KV, Modal, Notice, Select, StatusBadge, Tabs, Textarea, Toggle, useUI } from '../../components/ui'
import { cx, fmtDate, fmtDateTime, inr, toISODate, addDays } from '../../lib/format'
import { AdminHeader, Bar, DataTable, ExportButton, Guard, Kpi, useStaff, ACCESS } from './shared'
import { useDispatchJobs } from './Operations'

const run = (toast: ReturnType<typeof useUI>['toast'], r: { ok: boolean; error?: string }, t: string) => toast(r.ok ? { tone: 'ok', title: t } : { tone: 'bad', title: r.error! })

// The live demo member appears alongside the operational dataset.
function useAllMembers(): OpsMember[] {
  const { state } = useApp()
  const h = balance(state, 'hours'), c = balance(state, 'consult')
  const me: OpsMember = { id: 'LIVE', memberNo: state.membership.memberNo, name: state.member.name, planCode: state.membership.planCode, category: state.member.category, city: state.member.homeCity, status: state.membership.status, since: state.membership.startDate, peId: state.membership.peId, hoursUsed: h.used, hoursTotal: h.total, consultUsed: c.used, unpaidINR: state.invoices.reduce((a, i) => a + invoiceTotals(i, state).due, 0), email: 'r•••@example.com' }
  return [me, ...state.ops.members]
}

export function Members() {
  const { state, actions } = useApp()
  const { toast } = useUI()
  const { role } = useStaff()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') ?? 'members'
  const all = useAllMembers()
  const [q, setQ] = useState('')
  const [plan, setPlan] = useState('all')
  const [status, setStatus] = useState('all')
  const [city, setCity] = useState('all')
  const [open, setOpen] = useState<OpsMember>()
  const [reason, setReason] = useState('')
  const rows = all.filter(m => (plan === 'all' || m.planCode === plan) && (status === 'all' || m.status === status) && (city === 'all' || m.city === city) && (!q || `${m.name} ${m.memberNo}`.toLowerCase().includes(q.toLowerCase())))
  const redact = role === 'compliance' || role === 'finance'
  const current = open && all.find(m => m.id === open.id)
  return (
    <Guard area="members">
      <AdminHeader title="Members" sub={redact ? 'Personal contact details are redacted for your role.' : 'Membership, utilisation and status across all members.'}
        actions={<ExportButton scope="Member list" filename="members.csv" rows={[['Member no', 'Plan', 'City', 'Status', 'Hours used', 'Unpaid'], ...rows.map(m => [m.memberNo, m.planCode, m.city, m.status, `${m.hoursUsed}/${m.hoursTotal}`, m.unpaidINR])]} />} />
      <Tabs label="Members" value={tab} onChange={v => setParams(v === 'members' ? {} : { tab: v })} tabs={[{ value: 'members', label: 'Members', count: all.length }, { value: 'enquiries', label: 'Invitations & enquiries', count: state.ops.enquiries.filter(e => e.status === 'new').length }]} />
      {tab === 'members' ? (
        <>
          <div className="mb-4 flex flex-wrap gap-3">
            <Input aria-label="Search members" placeholder="Search name or member no." value={q} onChange={e => setQ(e.target.value)} className="max-w-xs" />
            <Select aria-label="Plan" value={plan} onChange={e => setPlan(e.target.value)} className="w-44"><option value="all">All plans</option>{PLANS.map(p => <option key={p.code} value={p.code}>{p.name}</option>)}</Select>
            <Select aria-label="Status" value={status} onChange={e => setStatus(e.target.value)} className="w-48"><option value="all">All statuses</option><option value="active">Active</option><option value="pending">Pending</option><option value="cancellation_requested">Cancellation requested</option><option value="suspended">Suspended</option></Select>
            <Select aria-label="City" value={city} onChange={e => setCity(e.target.value)} className="w-40"><option value="all">All cities</option>{CITIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
            {(q || plan !== 'all' || status !== 'all' || city !== 'all') && <Button variant="ghost" onClick={() => { setQ(''); setPlan('all'); setStatus('all'); setCity('all') }}>Clear</Button>}
          </div>
          <DataTable rows={rows} rowKey={m => m.id} onRow={m => { setOpen(m); setReason('') }}
            cols={[
              { h: 'Member', c: m => <span>{m.name}{m.id === 'LIVE' && <Badge tone="gold" className="ml-2" dot={false}>Live demo</Badge>}<span className="block text-[12px] text-dim">{m.memberNo} · {redact ? 'contact redacted' : m.email}</span></span> },
              { h: 'Plan', c: m => planByCode(m.planCode)?.name },
              { h: 'City', c: m => cityName(m.city) },
              { h: 'Hours used', c: m => `${m.hoursUsed} / ${m.hoursTotal}` },
              { h: 'Unpaid', c: m => (m.unpaidINR ? <span className="text-bad">{inr(m.unpaidINR)}</span> : '—') },
              { h: 'Status', c: m => <StatusBadge status={m.status} /> },
            ]} />
        </>
      ) : (
        <DataTable rows={state.ops.enquiries} rowKey={e => e.id}
          cols={[
            { h: 'Received', c: e => fmtDateTime(e.at) },
            { h: 'Type', c: e => <Badge tone={e.kind === 'invite' ? 'gold' : e.kind === 'corporate' ? 'blue' : 'neutral'}>{e.kind}</Badge> },
            { h: 'Contact', c: e => <span>{e.name}<span className="block text-[12px] text-dim">{redact ? 'redacted' : `${e.email} · ${e.phone}`}</span></span> },
            { h: 'Details', c: e => <span className="text-[13px] text-mute">{[e.interest, e.company, e.city && cityName(e.city), e.code && `code ${e.code}`, e.message].filter(Boolean).join(' · ') || '—'}</span> },
            { h: 'Status', c: e => (
              <Select aria-label={`Status of ${e.id}`} value={e.status} onChange={ev => run(toast, actions.updateEnquiry(e.id, ev.target.value as 'new'), 'Enquiry updated')} className="h-8 w-32 text-[12.5px]">
                <option value="new">New</option><option value="contacted">Contacted</option><option value="closed">Closed</option>
              </Select>) },
          ]} empty="No enquiries yet. Submissions from the public invitation, corporate and contact forms appear here." />
      )}
      {current && (
        <Modal open onClose={() => setOpen(undefined)} title={current.name} description={`${current.memberNo} · ${planByCode(current.planCode)?.name}`}
          footer={current.id !== 'LIVE' && role === 'super_admin' ? <>
            <Input aria-label="Reason" placeholder="Reason (required)" value={reason} onChange={e => setReason(e.target.value)} className="sm:max-w-xs" />
            {current.status === 'suspended'
              ? <Button onClick={() => run(toast, actions.setMemberStatus(current.id, 'active', reason), 'Membership reactivated')}>Reactivate</Button>
              : <Button variant="danger" onClick={() => run(toast, actions.setMemberStatus(current.id, 'suspended', reason), 'Membership suspended')}>Suspend</Button>}
          </> : undefined}>
          <KV items={[['Status', <StatusBadge key="s" status={current.status} />], ['Category', current.category], ['Home city', cityName(current.city)], ['Member since', fmtDate(current.since)], ['Personal Executive', staffExecName(current.peId)],
            ['Executive hours', `${current.hoursUsed} used of ${current.hoursTotal}`], ['Consultations used', String(current.consultUsed)], ['Outstanding', inr(current.unpaidINR)], ['Contact', redact ? 'Redacted for your role' : current.email],
            ...(current.corporateId ? [['Sponsor', state.ops.corporates.find(c => c.id === current.corporateId)?.name] as [string, string | undefined]] : [])]} />
          {current.id === 'LIVE' && <Notice className="mt-4">This is the live demo member. Status changes are disabled here to keep the member walkthrough intact.</Notice>}
        </Modal>
      )}
    </Guard>
  )
}

export function Corporates() {
  const { state, actions } = useApp()
  const { toast } = useUI()
  const { role } = useStaff()
  const list = state.ops.corporates.filter(c => role !== 'corporate_admin' || c.id === 'CORP-ACME')
  const [inv, setInv] = useState<Record<string, { name: string; emp: string }>>({})
  return (
    <Guard area="corporates">
      <AdminHeader title="Corporate accounts" sub={role === 'corporate_admin' ? 'Your sponsored roster. Personal sensitive records of employees are never visible to sponsors.' : 'Sponsors, seats and rosters.'} />
      <div className="space-y-5">
        {list.map(c => {
          const used = c.roster.filter(r => r.status !== 'removed').length
          const f = inv[c.id] ?? { name: '', emp: '' }
          return (
            <Card key={c.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div><p className="text-lg text-ivory">{c.name}</p><p className="text-[13px] text-mute">{planByCode(c.planCode)?.name} · contract to {fmtDate(c.contractEnd)} · {role === 'corporate_admin' || role === 'super_admin' ? c.contact : 'contact redacted'}</p></div>
                <div className="w-48"><Bar label="Seats allocated" value={used} max={c.seats} suffix={` / ${c.seats}`} /></div>
              </div>
              <div className="mt-4"><DataTable rows={c.roster} rowKey={r => r.id}
                cols={[
                  { h: 'Employee', c: r => r.name }, { h: 'Employee ID', c: r => r.employeeId },
                  { h: 'Status', c: r => <Badge tone={r.status === 'active' ? 'green' : r.status === 'pending_approval' ? 'amber' : r.status === 'removed' ? 'neutral' : 'blue'}>{r.status.replace('_', ' ')}</Badge> },
                  { h: '', cls: 'text-right', c: r => (role === 'corporate_admin' || role === 'super_admin') && r.status !== 'removed' ? (
                    <span className="inline-flex gap-1.5">
                      {r.status === 'pending_approval' && <Button size="sm" onClick={() => run(toast, actions.setRosterStatus(c.id, r.id, 'active'), 'Sponsor allocation approved')}>Approve</Button>}
                      <Button size="sm" variant="ghost" onClick={() => run(toast, actions.setRosterStatus(c.id, r.id, 'removed'), 'Removed from roster')}>Remove</Button>
                    </span>) : null },
                ]} /></div>
              {(role === 'corporate_admin' || role === 'super_admin') && (
                <form className="mt-4 flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); const r = actions.inviteEmployee(c.id, f.name, f.emp); run(toast, r, 'Invitation created — employee receives a code'); if (r.ok) setInv({ ...inv, [c.id]: { name: '', emp: '' } }) }}>
                  <Field label="Employee name" htmlFor={`in-${c.id}`}><Input id={`in-${c.id}`} value={f.name} onChange={e => setInv({ ...inv, [c.id]: { ...f, name: e.target.value } })} className="h-10" /></Field>
                  <Field label="Employee ID" htmlFor={`ie-${c.id}`}><Input id={`ie-${c.id}`} value={f.emp} onChange={e => setInv({ ...inv, [c.id]: { ...f, emp: e.target.value } })} className="h-10 w-36" /></Field>
                  <Button type="submit" variant="secondary">Invite employee</Button>
                </form>
              )}
            </Card>
          )
        })}
      </div>
    </Guard>
  )
}

const FIELDS: Record<string, { area: ConfigChange['area']; field: string; current: (code: string) => string }[]> = {
  plans: [
    { area: 'plan', field: 'Price (INR, excl. GST)', current: c => String(planByCode(c)?.priceINR ?? 'contract') },
    { area: 'plan', field: 'Term (years)', current: c => String(planByCode(c)?.termYears ?? 'contract') },
  ],
  benefits: [
    { area: 'benefit', field: 'Executive hours per benefit year', current: c => String(planByCode(c)?.execHoursPerYear) },
    { area: 'benefit', field: 'Consultations per benefit year', current: c => String(planByCode(c)?.consultationsPerYear) },
    { area: 'benefit', field: 'Documentation credit (INR)', current: c => String(planByCode(c)?.docCreditINR) },
  ],
}

export function PlansConfig() {
  const { state } = useApp()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'benefits' ? 'benefits' : 'plans'
  const [propose, setPropose] = useState(false)
  const { role } = useStaff()
  return (
    <Guard area={tab === 'benefits' ? 'benefits' : 'plans'}>
      <AdminHeader title={tab === 'benefits' ? 'Benefit configuration' : 'Membership plans'} sub="Versioned configuration with maker–checker approval. Changes take effect from a set date and never edit history."
        actions={role !== 'compliance' && <Button onClick={() => setPropose(true)}>Propose change</Button>} />
      <Tabs label="Configuration" value={tab} onChange={v => setParams(v === 'plans' ? {} : { tab: v })} tabs={[{ value: 'plans', label: 'Plans' }, { value: 'benefits', label: 'Benefits' }]} />
      <DataTable rows={PLANS} rowKey={p => p.code}
        cols={tab === 'plans' ? [
          { h: 'Plan', c: p => <span>{p.name}<span className="block text-[12px] text-dim">{p.code}</span></span> },
          { h: 'Audience', c: p => <span className="text-[13px] text-mute">{p.audience}</span> },
          { h: 'Term', c: p => (p.termYears ? `${p.termYears} y` : 'Contract') },
          { h: 'Price', c: p => (p.priceINR ? inr(p.priceINR) : 'Contract') },
          { h: 'Status', c: p => <Badge tone="amber">{p.pricingStatus}</Badge> },
        ] : [
          { h: 'Plan', c: p => p.name },
          { h: 'Executive hours / yr', c: p => p.execHoursPerYear },
          { h: 'Consultations / yr', c: p => p.consultationsPerYear },
          { h: 'Documentation credit', c: p => inr(p.docCreditINR) },
          { h: 'Anniversary rule', c: () => <span className="text-[13px] text-mute">Resets on plan start date (draft)</span> },
        ]} />
      <ChangeQueue areas={tab === 'benefits' ? ['benefit'] : ['plan']} />
      {propose && <ProposeModal kind={tab} onClose={() => setPropose(false)} />}
      <p className="mt-4 text-[12px] text-dim">Approved versions are recorded here; this prototype’s member experience continues to read the base draft configuration ({state.ops.configChanges.filter(c => c.status === 'approved').length} approved change(s) logged).</p>
    </Guard>
  )
}

function ChangeQueue({ areas }: { areas: ConfigChange['area'][] }) {
  const { state, actions } = useApp()
  const { toast } = useUI()
  const { role } = useStaff()
  const rows = state.ops.configChanges.filter(c => areas.includes(c.area))
  return (
    <div className="mt-8">
      <h2 className="mb-3 text-[17px]">Change requests</h2>
      <DataTable rows={rows} rowKey={c => c.id} empty="No change requests."
        cols={[
          { h: 'Change', c: c => <span>{c.target} · {c.field}<span className="block text-[12px] text-dim">{c.from} → <span className="text-gold">{c.to}</span> · effective {fmtDate(c.effectiveFrom)}</span><span className="block text-[12px] text-dim">“{c.reason}”</span></span> },
          { h: 'Proposed by', c: c => <span>{ROLE_LABEL[c.proposedBy]}<span className="block text-[12px] text-dim">{fmtDateTime(c.at)}</span></span> },
          { h: 'Status', c: c => <span><StatusBadge status={c.status} />{c.decidedBy && <span className="block text-[12px] text-dim">by {ROLE_LABEL[c.decidedBy]}</span>}</span> },
          { h: '', cls: 'text-right', c: c => c.status === 'pending' && (role === 'super_admin' || role === 'compliance') ? (
            <span className="inline-flex gap-1.5"><Button size="sm" variant="ghost" onClick={() => run(toast, actions.decideConfigChange(c.id, 'rejected'), 'Change rejected')}>Reject</Button><Button size="sm" onClick={() => run(toast, actions.decideConfigChange(c.id, 'approved'), 'Change approved')}>Approve</Button></span>) : null },
        ]} />
    </div>
  )
}

function ProposeModal({ kind, onClose }: { kind: 'plans' | 'benefits' | 'policy'; onClose: () => void }) {
  const { actions } = useApp()
  const { toast } = useUI()
  const policyFields = [
    { area: 'policy' as const, field: 'Free cancellation window (hours)', current: () => String(POLICY.freeCancelHours) },
    { area: 'policy' as const, field: 'Postpaid credit limit (INR)', current: () => String(POLICY.postpaidCreditLimitINR) },
    { area: 'approval' as const, field: 'Member approval threshold (INR)', current: () => String(POLICY.approvalThresholdINR) },
    { area: 'eligibility' as const, field: 'IND income threshold (₹ lakh p.a.)', current: () => '50' },
    { area: 'policy' as const, field: 'Cancellation non-refundable fee (INR)', current: () => String(CANCELLATION_POLICY.nonRefundableFeeINR) },
  ]
  const fields = kind === 'policy' ? policyFields : FIELDS[kind]
  const [target, setTarget] = useState(kind === 'policy' ? 'Platform policy' : PLANS[0].code)
  const [fi, setFi] = useState(0)
  const [to, setTo] = useState('')
  const [reason, setReason] = useState('')
  const [eff, setEff] = useState(toISODate(addDays(new Date(), 30)))
  const [err, setErr] = useState<string>()
  const f = fields[fi]
  const from = f.current(target)
  const submit = () => {
    const r = actions.proposeConfigChange({ area: f.area, target: kind === 'policy' ? target : planByCode(target)!.name, field: f.field, from, to, reason, effectiveFrom: eff })
    if (!r.ok) return setErr(r.error)
    toast({ tone: 'ok', title: 'Change proposed', body: 'A second approver must approve it.' }); onClose()
  }
  return (
    <Modal open onClose={onClose} title="Propose a configuration change" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={submit}>Submit for approval</Button></>}>
      <div className="grid gap-4">
        {kind !== 'policy' && <Field label="Plan" htmlFor="pt"><Select id="pt" value={target} onChange={e => setTarget(e.target.value)}>{PLANS.map(p => <option key={p.code} value={p.code}>{p.name}</option>)}</Select></Field>}
        <Field label="Setting" htmlFor="pf"><Select id="pf" value={fi} onChange={e => setFi(Number(e.target.value))}>{fields.map((x, i) => <option key={x.field} value={i}>{x.field}</option>)}</Select></Field>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Current value" htmlFor="pc"><Input id="pc" value={from} disabled /></Field><Field label="Proposed value" required htmlFor="pv"><Input id="pv" value={to} onChange={e => setTo(e.target.value)} /></Field></div>
        <Field label="Effective from" htmlFor="pe"><Input id="pe" type="date" min={toISODate(new Date())} value={eff} onChange={e => setEff(e.target.value)} /></Field>
        <Field label="Reason" required htmlFor="pr"><Textarea id="pr" value={reason} onChange={e => setReason(e.target.value)} className="min-h-16" /></Field>
        {err && <Notice tone="bad">{err}</Notice>}
      </div>
    </Modal>
  )
}

export function ServicesAdmin() {
  const { state, actions } = useApp()
  const { toast } = useUI()
  const { role } = useStaff()
  return (
    <Guard area="services">
      <AdminHeader title="Service catalogue" sub="Pausing a service hides it from the member catalogue immediately. Price changes go through change requests." />
      <DataTable rows={SERVICES} rowKey={s => s.id}
        cols={[
          { h: 'Service', c: s => <span>{s.name}<span className="block text-[12px] text-dim">{categoryName(s.categoryId)}</span></span> },
          { h: 'Funding', c: s => (s.funding === 'bundle_hours' ? 'Bundle hours' : 'Charged') },
          { h: 'Price', c: s => (s.funding === 'bundle_hours' ? `~${s.expectedHours} h` : `${inr(s.rateINR)}${s.rateUnit === 'hour' ? '/h' : ''} + GST`) },
          { h: 'Cities', c: s => s.cities.length },
          { h: 'SLA', c: s => (s.slaHours ? `${s.slaHours} h` : '—') },
          { h: 'Live', c: s => <Toggle label={<span className="sr-only">{s.name} available</span>} checked={!state.ops.catalogueDisabled.includes(s.id)} disabled={role !== 'super_admin'} onChange={() => run(toast, actions.toggleCatalogue(s.id), 'Catalogue updated')} /> },
        ]} />
    </Guard>
  )
}

export function Executives() {
  const { state, actions } = useApp()
  const { toast } = useUI()
  const jobs = useDispatchJobs()
  return (
    <Guard area="executives">
      <AdminHeader title="Executives" sub="Roster, skills, verification status and today’s workload." />
      <DataTable rows={ALL_EXECUTIVES} rowKey={e => e.id}
        cols={[
          { h: 'Executive', c: e => <span>{e.name}<span className="block text-[12px] text-dim">{e.role}</span></span> },
          { h: 'City', c: e => cityName(e.city) },
          { h: 'Skills', c: e => <span className="text-[13px] text-mute">{e.skills.join(', ')}</span> },
          { h: 'Verification', c: e => (e.bgCheck ? <span className="text-[13px]">{e.bgCheck.status} · {fmtDate(e.bgCheck.date, { month: 'short', year: 'numeric' })}</span> : '—') },
          { h: 'Workload', c: e => <div className="w-28"><Bar label="" value={jobs.filter(j => j.peId === e.id && j.status !== 'completed').length} max={e.maxVisitsPerDay} suffix={` / ${e.maxVisitsPerDay}`} /></div> },
          { h: 'Status', c: e => (
            <Select aria-label={`Status of ${e.name}`} value={state.ops.execStatus[e.id] ?? 'available'} onChange={ev => run(toast, actions.setExecStatus(e.id, ev.target.value as 'available'), 'Status updated')} className="h-8 w-32 text-[12.5px]">
              <option value="available">Available</option><option value="on_leave">On leave</option><option value="off_shift">Off shift</option>
            </Select>) },
        ]} />
    </Guard>
  )
}

export function Partners() {
  const { state, actions } = useApp()
  const { toast } = useUI()
  return (
    <Guard area="partners">
      <AdminHeader title="Partners" sub="Lending, asset-tracing, legal and insurance partners. Partner decisions remain partner-controlled." />
      <DataTable rows={state.ops.partners} rowKey={p => p.id}
        cols={[
          { h: 'Partner', c: p => <span>{p.name}<span className="block text-[12px] capitalize text-dim">{p.type.replace('_', ' ')}</span></span> },
          { h: 'SLA', c: p => `${p.slaDays} d` },
          { h: 'Avg turnaround', c: p => <span className={cx(p.avgTatDays > p.slaDays && 'text-bad')}>{p.avgTatDays ? `${p.avgTatDays} d` : '—'}</span> },
          { h: 'Open cases', c: p => p.casesOpen },
          { h: 'Credentials', c: p => (p.credentialsVerified ? <Badge tone="green">Verified</Badge> : <Button size="sm" variant="secondary" onClick={() => run(toast, actions.verifyPartner(p.id), 'Credentials verified')}>Verify</Button>) },
          { h: 'Payouts', c: p => (p.payoutReconciled ? 'Reconciled' : <span className="text-warn">Pending</span>) },
          { h: 'Status', c: p => <span className="inline-flex items-center gap-2"><Badge tone={p.status === 'active' ? 'green' : p.status === 'suspended' ? 'red' : 'amber'}>{p.status}</Badge>
            <Button size="sm" variant="ghost" onClick={() => run(toast, actions.setPartnerStatus(p.id, p.status === 'active' ? 'suspended' : 'active'), 'Partner updated')}>{p.status === 'active' ? 'Suspend' : 'Activate'}</Button></span> },
        ]} />
    </Guard>
  )
}

export function PaymentsAdmin() {
  const { state } = useApp()
  const inv = state.invoices.map(i => ({ i, t: invoiceTotals(i, state) }))
  const pays = state.payments
  return (
    <Guard area="payments">
      <AdminHeader title="Payments & reconciliation" sub="Invoices, gateway outcomes and refunds. Gateway is simulated; production reconciles against webhook-verified status."
        actions={<ExportButton scope="Invoices" filename="invoices.csv" rows={[['Invoice', 'Title', 'Total', 'Paid', 'Due', 'Status'], ...inv.map(({ i, t }) => [i.number, i.title, t.total, t.paid, t.due, t.status])]} />} />
      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Invoiced (live member)" value={inr(inv.reduce((a, x) => a + x.t.total, 0))} />
        <Kpi label="Collected" value={inr(inv.reduce((a, x) => a + x.t.paid, 0))} tone="gold" />
        <Kpi label="Outstanding (all members)" value={inr(inv.reduce((a, x) => a + x.t.due, 0) + state.ops.members.reduce((a, m) => a + m.unpaidINR, 0))} tone="bad" />
        <Kpi label="Gateway results" value={`${pays.filter(p => p.status === 'success').length} / ${pays.length}`} sub={`${pays.filter(p => p.status === 'failed').length} failed · ${pays.filter(p => p.status === 'pending').length} pending`} />
      </div>
      <DataTable rows={inv} rowKey={x => x.i.id}
        cols={[
          { h: 'Invoice', c: x => <span>{x.i.number}<span className="block text-[12px] text-dim">{x.i.title}</span></span> },
          { h: 'Issued', c: x => fmtDate(x.i.issueDate) }, { h: 'Due', c: x => fmtDate(x.i.dueDate) },
          { h: 'Total', c: x => inr(x.t.total) }, { h: 'Outstanding', c: x => inr(x.t.due) },
          { h: 'Status', c: x => <span><StatusBadge status={x.t.status} />{x.i.disputed && <Badge tone="amber" className="ml-1">query</Badge>}</span> },
        ]} />
      <h2 className="mb-3 mt-8 text-[17px]">Refund requests</h2>
      <DataTable rows={state.refunds} rowKey={r => r.id} empty="No refunds."
        cols={[{ h: 'Refund', c: r => r.id }, { h: 'Amount', c: r => inr(r.amount) }, { h: 'Reason', c: r => <span className="text-[13px] text-mute">{r.reason}</span> }, { h: 'Status', c: r => <Badge tone="blue">{r.status.replace('_', ' ')}</Badge> }]} />
    </Guard>
  )
}

export function Reports() {
  const { state } = useApp()
  const { role, can } = useStaff()
  const members = useAllMembers()
  const jobs = useDispatchJobs()
  const [from, setFrom] = useState(toISODate(addDays(new Date(), -90)))
  const [to, setTo] = useState(toISODate(new Date()))
  const [city, setCity] = useState('all')
  const inRange = (d: string) => d.slice(0, 10) >= from && d.slice(0, 10) <= to
  const mem = members.filter(m => city === 'all' || m.city === city)
  const reqs = state.requests.filter(r => inRange(r.createdAt) && (city === 'all' || r.city === city))
  const byPlan = PLANS.map(p => [p.name, mem.filter(m => m.planCode === p.code).length] as const)
  const util = mem.map(m => Math.round((m.hoursUsed / m.hoursTotal) * 100))
  const byStatus = ['submitted', 'awaiting_approval', 'scheduled', 'in_progress', 'completed', 'cancelled'].map(s => [s, reqs.filter(r => r.status === s).length] as const)
  const inv = state.invoices.filter(i => inRange(i.issueDate)).map(i => invoiceTotals(i, state))
  const execPerf = ALL_EXECUTIVES.filter(e => city === 'all' || e.city === city).map(e => {
    const done = jobs.filter(j => j.peId === e.id && j.status === 'completed').length + state.requests.filter(r => r.assignedTo === e.id && r.status === 'completed').length
    const complaints = state.supportCases.filter(c => c.type === 'complaint' && state.requests.find(r => r.id === c.relatedRequestId)?.assignedTo === e.id).length
    return { e, done, complaints, onTime: complaints ? 90 : 100 }
  })
  const corporate = role === 'corporate_admin'
  return (
    <Guard area="reports">
      <AdminHeader title="Reports" sub={corporate ? 'Aggregate sponsor reporting — no personal records.' : 'Membership, utilisation, requests, finance, executives, corporate and partners.'}
        actions={<ExportButton scope={`Report ${from}–${to}`} filename="report.csv" rows={[['Metric', 'Value'], ...byPlan.map(([k, v]) => [`Members · ${k}`, v]), ...byStatus.map(([k, v]) => [`Requests · ${k}`, v])]} />} />
      <Card className="mb-6 flex flex-wrap items-end gap-3 p-4">
        <Field label="From" htmlFor="rf"><Input id="rf" type="date" value={from} onChange={e => setFrom(e.target.value)} className="h-10 w-44" /></Field>
        <Field label="To" htmlFor="rt"><Input id="rt" type="date" value={to} onChange={e => setTo(e.target.value)} className="h-10 w-44" /></Field>
        <Field label="City" htmlFor="rc"><Select id="rc" value={city} onChange={e => setCity(e.target.value)} className="h-10 w-44"><option value="all">All cities</option>{CITIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Button variant="ghost" onClick={() => { setFrom(toISODate(addDays(new Date(), -90))); setTo(toISODate(new Date())); setCity('all') }}>Reset</Button>
      </Card>
      {corporate ? (
        <div className="grid gap-5 md:grid-cols-2">
          {state.ops.corporates.filter(c => c.id === 'CORP-ACME').map(c => {
            const ms = state.ops.members.filter(m => m.corporateId === c.id)
            return <Card key={c.id} className="space-y-4 p-5"><h2 className="text-[17px]">{c.name}</h2><Bar label="Seats used" value={c.roster.filter(r => r.status === 'active').length} max={c.seats} /><Bar label="Executive hours used (aggregate)" value={ms.reduce((a, m) => a + m.hoursUsed, 0)} max={ms.reduce((a, m) => a + m.hoursTotal, 0)} /><Bar label="Consultations used (aggregate)" value={ms.reduce((a, m) => a + m.consultUsed, 0)} max={ms.length * 5} /></Card>
          })}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-2">
          <Card className="space-y-3 p-5"><h2 className="text-[17px]">Membership by plan</h2>{byPlan.map(([k, v]) => <Bar key={k} label={k} value={v} max={Math.max(...byPlan.map(x => x[1]), 1)} />)}</Card>
          <Card className="space-y-3 p-5"><h2 className="text-[17px]">Member utilisation</h2>
            <Bar label="Average executive-hour utilisation" value={Math.round(util.reduce((a, x) => a + x, 0) / Math.max(1, util.length))} max={100} suffix="%" />
            <Bar label="Members above 80% of hours" value={util.filter(x => x >= 80).length} max={mem.length} />
            <Bar label="Consultations used (all)" value={mem.reduce((a, m) => a + m.consultUsed, 0)} max={mem.length * 5} />
          </Card>
          {can('requests') && <Card className="space-y-3 p-5"><h2 className="text-[17px]">Service requests ({reqs.length})</h2>{byStatus.map(([k, v]) => <Bar key={k} label={k.replace('_', ' ')} value={v} max={Math.max(1, reqs.length)} />)}</Card>}
          {can('payments') && <Card className="space-y-3 p-5"><h2 className="text-[17px]">Financial</h2><KV items={[['Invoiced', inr(inv.reduce((a, x) => a + x.total, 0))], ['Collected', inr(inv.reduce((a, x) => a + x.paid, 0))], ['Outstanding', inr(inv.reduce((a, x) => a + x.due, 0))], ['Documentation credit applied', inr(balance(state, 'doc').used)]]} /></Card>}
          <Card className="p-5 lg:col-span-2"><h2 className="mb-3 text-[17px]">Executive performance</h2>
            <DataTable rows={execPerf} rowKey={x => x.e.id} cols={[{ h: 'Executive', c: x => x.e.name }, { h: 'City', c: x => cityName(x.e.city) }, { h: 'Completed', c: x => x.done }, { h: 'Complaints', c: x => x.complaints }, { h: 'On-time (demo)', c: x => `${x.onTime}%` }]} />
          </Card>
          <Card className="space-y-3 p-5"><h2 className="text-[17px]">Corporate</h2>{state.ops.corporates.map(c => <Bar key={c.id} label={c.name} value={c.roster.filter(r => r.status === 'active').length} max={c.seats} suffix={` / ${c.seats} seats`} />)}</Card>
          <Card className="space-y-3 p-5"><h2 className="text-[17px]">Partner performance (avg turnaround vs SLA, days)</h2>{state.ops.partners.filter(p => p.avgTatDays).map(p => <Bar key={p.id} label={`${p.name} · SLA ${p.slaDays} d`} value={p.avgTatDays} max={Math.max(p.slaDays, p.avgTatDays)} suffix=" d" />)}</Card>
        </div>
      )}
      <p className="mt-4 text-[12px] text-dim">Demonstration data. PII is redacted by role; exports record requester, purpose, scope and expiry.</p>
    </Guard>
  )
}

export function Audit() {
  const { state } = useApp()
  const [q, setQ] = useState('')
  const [from, setFrom] = useState('')
  const [src, setSrc] = useState('all')
  const entries = useMemo(() => {
    const out: { id: string; at: string; actor: string; role: string; action: string; entity: string; detail?: string; src: string }[] = state.ops.audit.map(a => ({ ...a, src: 'admin' }))
    state.requests.forEach(r => r.timeline.forEach(e => out.push({ id: e.id + r.id, at: e.at, actor: e.actor, role: e.actor === state.member.name ? 'member' : 'operations', action: e.label, entity: r.id, detail: e.detail, src: 'request' })))
    state.ledger.forEach(l => out.push({ id: l.id, at: l.at, actor: l.actor, role: 'system', action: `Ledger ${l.kind}`, entity: l.refId ?? l.ent, detail: `${l.description} (${l.amount > 0 ? '+' : ''}${l.amount})`, src: 'ledger' }))
    state.documents.forEach(d => d.accessLog.forEach(a => out.push({ id: a.id + d.id, at: a.at, actor: a.actor, role: 'document', action: `Document ${a.action.replace(/_/g, ' ')}`, entity: d.id, detail: a.detail, src: 'document' })))
    state.payments.forEach(p => out.push({ id: p.id, at: p.at, actor: 'Payment gateway (simulated)', role: 'system', action: `Payment ${p.status}`, entity: p.invoiceId, detail: `${inr(p.amount)} · ${p.reference}`, src: 'payment' }))
    state.consents.forEach(c => out.push({ id: 'c' + c.key, at: c.at, actor: state.member.name, role: 'member', action: `Consent ${c.granted ? 'granted' : 'withdrawn'}`, entity: c.label, detail: c.version, src: 'consent' }))
    return out.sort((a, b) => b.at.localeCompare(a.at))
  }, [state])
  const rows = entries.filter(e => (src === 'all' || e.src === src) && (!from || e.at.slice(0, 10) >= from) && (!q || `${e.actor} ${e.action} ${e.entity} ${e.detail ?? ''}`.toLowerCase().includes(q.toLowerCase())))
  return (
    <Guard area="audit">
      <AdminHeader title="Audit logs" sub="Tamper-evident business events: admin actions, request transitions, ledger, document access, payments and consent."
        actions={<ExportButton scope="Audit log" filename="audit-log.csv" rows={[['Time', 'Actor', 'Role', 'Action', 'Entity', 'Detail'], ...rows.map(e => [e.at, e.actor, e.role, e.action, e.entity, e.detail ?? ''])]} />} />
      <div className="mb-4 flex flex-wrap gap-3">
        <Input aria-label="Search audit log" placeholder="Search actor, action, entity" value={q} onChange={e => setQ(e.target.value)} className="max-w-xs" />
        <Select aria-label="Source" value={src} onChange={e => setSrc(e.target.value)} className="w-44"><option value="all">All sources</option>{['admin', 'request', 'ledger', 'document', 'payment', 'consent'].map(x => <option key={x}>{x}</option>)}</Select>
        <Input aria-label="From date" type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-44" />
      </div>
      <DataTable rows={rows.slice(0, 150)} rowKey={e => e.id}
        cols={[
          { h: 'Time', c: e => <span className="whitespace-nowrap text-[13px]">{fmtDateTime(e.at)}</span> },
          { h: 'Actor', c: e => <span>{e.actor}<span className="block text-[12px] text-dim">{ROLE_LABEL[e.role] ?? e.role}</span></span> },
          { h: 'Action', c: e => e.action },
          { h: 'Entity', c: e => <span className="text-[13px] text-mute">{e.entity}</span> },
          { h: 'Detail', c: e => <span className="text-[13px] text-mute">{e.detail ?? '—'}</span> },
        ]} />
      <p className="mt-3 text-[12px] text-dim">Showing {Math.min(150, rows.length)} of {rows.length} events.</p>
    </Guard>
  )
}

export function SettingsAdmin() {
  const { state, actions } = useApp()
  const { toast } = useUI()
  const { role } = useStaff()
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') ?? 'users'
  const [name, setName] = useState('')
  const [newRole, setNewRole] = useState<StaffRole>('ops_supervisor')
  const [propose, setPropose] = useState(false)
  const s = state.ops.settings
  const superAdmin = role === 'super_admin'
  return (
    <Guard area="settings">
      <AdminHeader title="Settings" />
      <Tabs label="Settings" value={tab} onChange={v => setParams({ tab: v })} tabs={[{ value: 'users', label: 'Users & roles' }, { value: 'policy', label: 'Policy, eligibility & approvals' }, { value: 'content', label: 'Content' }, { value: 'system', label: 'System' }]} />
      {tab === 'users' && (
        <div className="space-y-6">
          <DataTable rows={state.ops.staff} rowKey={u => u.id}
            cols={[
              { h: 'User', c: u => u.name }, { h: 'Role', c: u => ROLE_LABEL[u.role] }, { h: 'City', c: u => (u.city ? cityName(u.city) : 'All') },
              { h: 'MFA', c: u => (u.mfa ? 'Enrolled' : <span className="text-warn">Not enrolled</span>) }, { h: 'Last sign-in', c: u => (u.lastLogin ? fmtDateTime(u.lastLogin) : '—') },
              { h: 'Status', c: u => <span className="inline-flex items-center gap-2"><Badge tone={u.status === 'active' ? 'green' : 'neutral'}>{u.status}</Badge>{superAdmin && <Button size="sm" variant="ghost" onClick={() => run(toast, actions.toggleStaffUser(u.id), 'User updated')}>{u.status === 'active' ? 'Disable' : 'Enable'}</Button>}</span> },
            ]} />
          {superAdmin && (
            <form className="flex flex-wrap items-end gap-2" onSubmit={e => { e.preventDefault(); const r = actions.addStaffUser(name, newRole); run(toast, r, 'User added — invitation sent (simulated)'); if (r.ok) setName('') }}>
              <Field label="Name" htmlFor="un"><Input id="un" value={name} onChange={e => setName(e.target.value)} className="h-10" /></Field>
              <Field label="Role" htmlFor="ur"><Select id="ur" value={newRole} onChange={e => setNewRole(e.target.value as StaffRole)} className="h-10 w-60">{Object.entries(ROLE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
              <Button type="submit" variant="secondary">Add user</Button>
            </form>
          )}
          <Card className="overflow-x-auto p-5">
            <h2 className="mb-3 text-[15px]">Role permissions</h2>
            <table className="w-full min-w-[640px] text-[13px]">
              <thead><tr><th className="py-2 text-left font-normal text-dim">Module</th>{Object.values(ROLE_LABEL).map(r => <th key={r} className="px-2 py-2 font-normal text-dim">{r}</th>)}</tr></thead>
              <tbody className="divide-y divide-line">{Object.entries(ACCESS).map(([area, roles]) => <tr key={area}><td className="py-2 capitalize">{area}</td>{Object.keys(ROLE_LABEL).map(r => <td key={r} className="px-2 text-center">{roles.includes(r as StaffRole) ? <span className="text-gold">●</span> : <span className="text-dim">—</span>}</td>)}</tr>)}</tbody>
            </table>
          </Card>
        </div>
      )}
      {tab === 'policy' && (
        <div>
          <Card className="mb-5 p-5"><KV items={[['Free cancellation window', `${POLICY.freeCancelHours} h`], ['Late-cancel consumption', `${POLICY.lateCancelConsumesHours} h / 1 credit`], ['Postpaid credit limit', inr(POLICY.postpaidCreditLimitINR)], ['Member approval threshold', inr(POLICY.approvalThresholdINR)], ['IND eligibility', 'Self-declared income above ₹50 lakh p.a.'], ['Refund example policy', CANCELLATION_POLICY.label]]} /></Card>
          {role !== 'compliance' && <Button onClick={() => setPropose(true)}>Propose policy change</Button>}
          <ChangeQueue areas={['policy', 'eligibility', 'approval', 'catalogue']} />
          {propose && <ProposeModal kind="policy" onClose={() => setPropose(false)} />}
        </div>
      )}
      {tab === 'content' && (
        <Card className="p-5">
          <Notice className="mb-4" title="Content management">Public website copy and FAQs are versioned content. In this prototype they are read-only and sourced from configuration.</Notice>
          <ul className="divide-y divide-line">{FAQ.map(f => <li key={f.q} className="py-3"><p className="text-ivory">{f.q}</p><p className="text-[13px] text-mute">{f.a}</p></li>)}</ul>
        </Card>
      )}
      {tab === 'system' && (
        <Card className="max-w-2xl p-5">
          <div className="divide-y divide-line">
            <Toggle label="Maintenance banner" description="Show a scheduled-maintenance notice to staff and members." checked={s.maintenanceBanner} disabled={!superAdmin} onChange={v => run(toast, actions.updateSettings({ maintenanceBanner: v }), 'Saved')} />
            <Toggle label="AI concierge enabled" description="Members can use the simulated AI assistant." checked={s.aiAssistantEnabled} disabled={!superAdmin} onChange={v => run(toast, actions.updateSettings({ aiAssistantEnabled: v }), 'Saved')} />
          </div>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {([['sessionTimeoutMin', 'Session timeout (min)'], ['otpTtlSec', 'OTP lifetime (sec)'], ['retentionDays', 'Document retention (days)']] as const).map(([k, l]) => (
              <Field key={k} label={l} htmlFor={k}><Input id={k} type="number" defaultValue={s[k]} disabled={!superAdmin} onBlur={e => Number(e.target.value) !== s[k] && run(toast, actions.updateSettings({ [k]: Number(e.target.value) }), 'Saved')} /></Field>
            ))}
          </div>
          {!superAdmin && <p className="mt-3 text-[12.5px] text-dim">Only the enterprise administrator can change system settings.</p>}
        </Card>
      )}
    </Guard>
  )
}
