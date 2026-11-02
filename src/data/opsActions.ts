// Actions for the internal portals (PE app, dispatch, admin, corporate) and public enquiry forms.
// Every staff action is role-checked here (not only in the UI) and written to the audit log.

import type { AppState, ConfigChange, Enquiry, Result, StaffRole, VisitorRequest } from './types'
import { ALL_EXECUTIVES, ROLE_LABEL, staffExecName } from './opsSeed'
import { nowISO } from '../lib/format'

type Mutate = <T>(fn: (s: AppState) => Result<T>) => Result<T>
type Later = (ms: number, fn: (s: AppState) => void) => void

const ok = <T,>(data: T): Result<T> => ({ ok: true, data })
const fail = (error: string): Result<never> => ({ ok: false, error })
const nid = (s: AppState, key: string, prefix: string) => `${prefix}-${(s.counters[key] = (s.counters[key] ?? 0) + 1)}`
const staffName = (s: AppState) => s.ops.staff.find(x => x.role === s.session.staffRole)?.name ?? ROLE_LABEL[s.session.staffRole ?? ''] ?? 'Staff'

function audit(s: AppState, action: string, entity: string, detail?: string) {
  s.ops.audit.unshift({ id: nid(s, 'audit', 'AUD'), at: nowISO(), actor: staffName(s), role: s.session.staffRole ?? s.session.portal ?? 'system', action, entity, detail })
}
function need(s: AppState, roles: StaffRole[]) {
  if (s.session.portal !== 'admin' || !s.session.staffRole) return 'Staff sign-in required.'
  if (s.session.staffRole !== 'super_admin' && !roles.includes(s.session.staffRole)) return `Your role (${ROLE_LABEL[s.session.staffRole]}) cannot perform this action.`
  return undefined
}
function notifyMember(s: AppState, title: string, body: string, link: string) {
  s.notifications.unshift({ id: nid(s, 'notification', 'N'), type: 'request', title, body, at: nowISO(), read: false, link })
}
const VISITOR_RATE = 1800

export function opsActions(mutate: Mutate, later: Later) {
  return {
    // ---------- public forms ----------
    submitEnquiry(kind: Enquiry['kind'], d: Omit<Enquiry, 'id' | 'kind' | 'at' | 'status'>): Result<string> {
      return mutate(s => {
        if (!d.name.trim()) return fail('Enter your full name.')
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return fail('Enter a valid email address.')
        if (d.phone.replace(/\D/g, '').length < 8) return fail('Enter a valid mobile number with country code.')
        if (kind === 'corporate' && !d.company?.trim()) return fail('Enter your company name.')
        const id = nid(s, 'enquiry', 'ENQ')
        s.ops.enquiries.unshift({ ...d, id, kind, at: nowISO(), status: 'new' })
        return ok(id)
      })
    },
    updateEnquiry(id: string, status: Enquiry['status']) {
      return mutate(s => {
        const e = need(s, ['ops_supervisor', 'compliance']); if (e) return fail(e)
        const q = s.ops.enquiries.find(x => x.id === id); if (!q) return fail('Not found.')
        q.status = status; audit(s, `Enquiry marked ${status}`, id)
        return ok(undefined)
      })
    },

    // ---------- PE mobile ----------
    peAddNote(apptId: string, text: string, attachment?: string) {
      return mutate(s => {
        const a = s.appointments.find(x => x.id === apptId)
        if (!a?.visit || s.session.portal !== 'pe' || a.peId !== s.session.actorId) return fail('Not your job.')
        if (!text.trim() && !attachment) return fail('Write a note or attach a file.')
        ;(a.visit.peNotes ??= []).push({ id: nid(s, 'event', 'PN'), at: nowISO(), text: text.trim(), attachment })
        return ok(undefined)
      })
    },
    peAddExpense(apptId: string, label: string, amount: number) {
      return mutate(s => {
        const a = s.appointments.find(x => x.id === apptId)
        if (!a?.visit || s.session.portal !== 'pe' || a.peId !== s.session.actorId) return fail('Not your job.')
        if (!label.trim() || !(amount > 0)) return fail('Enter a description and amount.')
        ;(a.visit.expenses ??= []).push({ id: nid(s, 'event', 'EX'), at: nowISO(), label: label.trim(), amount })
        return ok(undefined)
      })
    },
    peTogglePause(apptId: string) {
      return mutate(s => {
        const a = s.appointments.find(x => x.id === apptId)
        if (!a?.visit || s.session.portal !== 'pe' || a.peId !== s.session.actorId) return fail('Not your job.')
        if (a.visit.stage !== 'in_progress') return fail('Only an active visit can be paused.')
        a.visit.paused = !a.visit.paused
        a.visit.events.push({ id: nid(s, 'event', 'VE'), stage: 'note', at: nowISO(), note: a.visit.paused ? 'Visit paused by executive' : 'Visit resumed' })
        return ok(undefined)
      })
    },

    // ---------- dispatch ----------
    assignJob(ref: string, peId: string, reason: string) {
      return mutate(s => {
        const e = need(s, ['ops_supervisor']); if (e) return fail(e)
        if (!reason.trim()) return fail('A reason is required for every assignment change.')
        if (s.ops.execStatus[peId] && s.ops.execStatus[peId] !== 'available') return fail(`${staffExecName(peId)} is not available.`)
        const to = staffExecName(peId)
        const job = s.ops.jobs.find(j => j.id === ref)
        if (job) {
          const from = staffExecName(job.peId) ?? 'Unassigned'
          job.peId = peId
          if (job.status === 'unassigned' || job.status === 'exception') job.status = 'assigned'
          job.exception = undefined
          audit(s, job.peId && from !== 'Unassigned' ? 'Reassigned job' : 'Assigned job', ref, `${from} → ${to} · reason: ${reason} · member notified (simulated)`)
          return ok(undefined)
        }
        const a = s.appointments.find(x => x.id === ref)
        if (!a) return fail('Job not found.')
        const from = staffExecName(a.peId) ?? 'Unassigned'
        a.peId = peId; a.source = 'city_pool'
        a.history.push({ at: nowISO(), label: `Reassigned ${from} → ${to}` })
        const r = s.requests.find(x => x.id === a.requestId)
        if (r) {
          r.assignedTo = peId
          r.timeline.push({ id: nid(s, 'event', 'EV'), at: nowISO(), actor: staffName(s), label: `Executive changed: ${from} → ${to}`, detail: reason })
        }
        notifyMember(s, 'Your executive has changed', `${to} will now handle “${a.title}”. Reason: ${reason}.`, r ? `/requests/${r.id}` : `/appointments/${a.id}`)
        audit(s, 'Reassigned job', ref, `${from} → ${to} · reason: ${reason} · member notified`)
        return ok(undefined)
      })
    },
    resolveException(jobId: string, note: string) {
      return mutate(s => {
        const e = need(s, ['ops_supervisor']); if (e) return fail(e)
        const j = s.ops.jobs.find(x => x.id === jobId)
        if (!j || j.status !== 'exception') return fail('No open exception.')
        if (!note.trim()) return fail('Record how the exception was resolved.')
        audit(s, 'Resolved exception', jobId, `${j.exception} — ${note}`)
        j.status = j.peId ? 'in_progress' : 'unassigned'; j.exception = undefined
        return ok(undefined)
      })
    },
    setExecStatus(peId: string, status: 'available' | 'on_leave' | 'off_shift') {
      return mutate(s => {
        const e = need(s, ['ops_supervisor']); if (e) return fail(e)
        s.ops.execStatus[peId] = status
        audit(s, `Executive marked ${status.replace('_', ' ')}`, staffExecName(peId) ?? peId)
        return ok(undefined)
      })
    },

    // ---------- configuration (maker–checker) ----------
    proposeConfigChange(c: Pick<ConfigChange, 'area' | 'target' | 'field' | 'from' | 'to' | 'reason' | 'effectiveFrom'>) {
      return mutate(s => {
        const e = need(s, ['finance', 'ops_supervisor', 'compliance']); if (e) return fail(e)
        if (!c.target || !c.field || !c.to.trim() || !c.reason.trim()) return fail('Target, field, new value and reason are required.')
        if (c.to.trim() === c.from.trim()) return fail('The new value is the same as the current value.')
        const id = nid(s, 'config', 'CC')
        s.ops.configChanges.unshift({ ...c, to: c.to.trim(), id, proposedBy: s.session.staffRole!, at: nowISO(), status: 'pending' })
        audit(s, 'Proposed config change', id, `${c.target} · ${c.field}: ${c.from} → ${c.to}`)
        return ok(id)
      })
    },
    decideConfigChange(id: string, decision: 'approved' | 'rejected') {
      return mutate(s => {
        const e = need(s, ['compliance']); if (e) return fail(e)
        const c = s.ops.configChanges.find(x => x.id === id)
        if (!c || c.status !== 'pending') return fail('Already decided.')
        if (c.proposedBy === s.session.staffRole) return fail('Segregation of duties: the proposer cannot approve their own change.')
        c.status = decision; c.decidedBy = s.session.staffRole; c.decidedAt = nowISO()
        audit(s, `Config change ${decision}`, id, `${c.target} · ${c.field} → ${c.to} (effective ${c.effectiveFrom})`)
        return ok(undefined)
      })
    },
    toggleCatalogue(serviceId: string) {
      return mutate(s => {
        const e = need(s, []); if (e) return fail(e)
        const off = s.ops.catalogueDisabled.includes(serviceId)
        s.ops.catalogueDisabled = off ? s.ops.catalogueDisabled.filter(x => x !== serviceId) : [...s.ops.catalogueDisabled, serviceId]
        audit(s, off ? 'Service re-enabled' : 'Service paused in catalogue', serviceId)
        return ok(undefined)
      })
    },

    // ---------- members & corporate ----------
    setMemberStatus(memberId: string, status: 'active' | 'suspended', reason: string) {
      return mutate(s => {
        const e = need(s, []); if (e) return fail(e)
        const m = s.ops.members.find(x => x.id === memberId); if (!m) return fail('Not found.')
        if (!reason.trim()) return fail('A reason is required.')
        m.status = status
        audit(s, status === 'suspended' ? 'Suspended membership' : 'Reactivated membership', m.memberNo, reason)
        return ok(undefined)
      })
    },
    inviteEmployee(corpId: string, name: string, employeeId: string) {
      return mutate(s => {
        const e = need(s, ['corporate_admin']); if (e) return fail(e)
        const c = s.ops.corporates.find(x => x.id === corpId); if (!c) return fail('Not found.')
        if (!name.trim() || !employeeId.trim()) return fail('Name and employee ID are required.')
        if (c.roster.some(r => r.employeeId === employeeId.trim() && r.status !== 'removed')) return fail('This employee is already on the roster.')
        if (c.roster.filter(r => r.status !== 'removed').length >= c.seats) return fail('All sponsored seats are allocated.')
        c.roster.push({ id: nid(s, 'roster', 'RS'), name: name.trim(), employeeId: employeeId.trim(), status: 'invited' })
        audit(s, 'Invited employee', c.name, `${name} (${employeeId})`)
        return ok(undefined)
      })
    },
    setRosterStatus(corpId: string, rosterId: string, status: 'active' | 'removed') {
      return mutate(s => {
        const e = need(s, ['corporate_admin']); if (e) return fail(e)
        const r = s.ops.corporates.find(x => x.id === corpId)?.roster.find(x => x.id === rosterId); if (!r) return fail('Not found.')
        r.status = status
        audit(s, status === 'active' ? 'Sponsor approved allocation' : 'Removed from roster', corpId, r.name)
        return ok(undefined)
      })
    },

    // ---------- corporate visitor concierge (S24) ----------
    createVisitorRequest(v: Omit<VisitorRequest, 'id' | 'quoteINR' | 'status' | 'timeline' | 'assignedPe'>): Result<string> {
      return mutate(s => {
        const e = need(s, ['corporate_admin']); if (e) return fail(e)
        if (!v.visitorName.trim() || !v.company.trim() || !v.purpose.trim()) return fail('Visitor, company and purpose are required.')
        if (!v.from || !v.to || v.to < v.from) return fail('Choose valid visit dates.')
        if (!(v.hours >= 4)) return fail('Minimum 4 hours.')
        const id = nid(s, 'visitor', 'VIS')
        const quote = Math.round(v.hours * VISITOR_RATE * 1.18)
        s.ops.visitors.unshift({ ...v, id, quoteINR: quote, status: 'awaiting_budget_approval', timeline: [
          { id: nid(s, 'event', 'VT'), at: nowISO(), actor: staffName(s), label: 'Visitor request submitted' },
          { id: nid(s, 'event', 'VT'), at: nowISO(), actor: 'EZIT corporate desk', label: `Quote issued — ₹${quote.toLocaleString('en-IN')} incl. GST (${v.hours} h × ₹${VISITOR_RATE}, sponsor rate)` },
        ] })
        audit(s, 'Created visitor request', id, `${v.visitorName} · ${v.city}`)
        return ok(id)
      })
    },
    decideVisitorBudget(id: string, approve: boolean) {
      return mutate(s => {
        const e = need(s, ['corporate_admin']); if (e) return fail(e)
        const v = s.ops.visitors.find(x => x.id === id)
        if (!v || v.status !== 'awaiting_budget_approval') return fail('Nothing to approve.')
        v.status = approve ? 'confirmed' : 'declined'
        if (approve) v.assignedPe = ALL_EXECUTIVES.find(x => x.city === v.city && s.ops.execStatus[x.id] === 'available')?.id
        v.timeline.push({ id: nid(s, 'event', 'VT'), at: nowISO(), actor: staffName(s), label: approve ? 'Budget approved by sponsor' : 'Budget declined by sponsor' })
        if (approve) v.timeline.push({ id: nid(s, 'event', 'VT'), at: nowISO(), actor: 'City dispatch', label: v.assignedPe ? `Assigned to ${staffExecName(v.assignedPe)}` : 'Awaiting executive assignment' })
        audit(s, approve ? 'Approved visitor budget' : 'Declined visitor budget', id, `₹${v.quoteINR.toLocaleString('en-IN')}`)
        return ok(undefined)
      })
    },
    advanceVisitor(id: string) {
      return mutate(s => {
        const e = need(s, ['ops_supervisor']); if (e) return fail(e)
        const v = s.ops.visitors.find(x => x.id === id)
        if (!v || !['confirmed', 'in_progress'].includes(v.status)) return fail('Visit is not active.')
        v.status = v.status === 'confirmed' ? 'in_progress' : 'completed'
        v.timeline.push({ id: nid(s, 'event', 'VT'), at: nowISO(), actor: staffName(s), label: v.status === 'in_progress' ? 'Visitor arrived — concierge support active' : 'Visit completed — invoice to sponsor entity' })
        audit(s, `Visitor ${v.status.replace('_', ' ')}`, id)
        return ok(undefined)
      })
    },

    // ---------- partners, users, settings ----------
    setPartnerStatus(id: string, status: 'active' | 'suspended') {
      return mutate(s => {
        const e = need(s, ['compliance']); if (e) return fail(e)
        const p = s.ops.partners.find(x => x.id === id); if (!p) return fail('Not found.')
        if (status === 'active' && !p.credentialsVerified) return fail('Verify partner credentials before activation.')
        p.status = status; audit(s, `Partner ${status}`, p.name)
        return ok(undefined)
      })
    },
    verifyPartner(id: string) {
      return mutate(s => {
        const e = need(s, ['compliance']); if (e) return fail(e)
        const p = s.ops.partners.find(x => x.id === id); if (!p) return fail('Not found.')
        p.credentialsVerified = true; audit(s, 'Verified partner credentials', p.name)
        return ok(undefined)
      })
    },
    addStaffUser(name: string, role: StaffRole) {
      return mutate(s => {
        const e = need(s, []); if (e) return fail(e)
        if (!name.trim()) return fail('Enter a name.')
        s.ops.staff.push({ id: nid(s, 'staff', 'STF'), name: name.trim(), role, status: 'active', mfa: false, lastLogin: '' })
        audit(s, 'Added staff user', name, ROLE_LABEL[role])
        return ok(undefined)
      })
    },
    toggleStaffUser(id: string) {
      return mutate(s => {
        const e = need(s, []); if (e) return fail(e)
        const u = s.ops.staff.find(x => x.id === id); if (!u) return fail('Not found.')
        if (u.role === s.session.staffRole && u.status === 'active' && s.ops.staff.filter(x => x.role === u.role && x.status === 'active').length === 1) return fail('You cannot disable the last active user in your own role.')
        u.status = u.status === 'active' ? 'disabled' : 'active'
        audit(s, u.status === 'active' ? 'Enabled staff user' : 'Disabled staff user', u.name)
        return ok(undefined)
      })
    },
    updateSettings(patch: Partial<AppState['ops']['settings']>) {
      return mutate(s => {
        const e = need(s, []); if (e) return fail(e)
        Object.assign(s.ops.settings, patch)
        audit(s, 'Updated system settings', 'Settings', Object.entries(patch).map(([k, v]) => `${k}=${v}`).join(', '))
        return ok(undefined)
      })
    },
    logExport(scope: string, purpose: string) {
      return mutate(s => {
        if (!purpose.trim()) return fail('State the purpose of this export.')
        audit(s, 'Exported data', scope, `Purpose: ${purpose} · expires in 7 days`)
        return ok(undefined)
      })
    },
  }
}
