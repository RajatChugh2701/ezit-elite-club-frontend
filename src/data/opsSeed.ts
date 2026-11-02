// Fictional operations data for the internal portals (dispatch, admin, reports).
// Every name and number here is demonstration data.

import type { CityId, Executive, OpsState, OpsJob } from './types'
import { EXECUTIVES } from './config'
import { addDays, pad, toISODate } from '../lib/format'

const extra = (id: string, name: string, city: CityId, years: number, skills: string[]): Executive => ({
  id, name, kind: 'pool', role: 'Personal Executive', city, experienceYears: years, languages: ['English', 'Hindi'],
  workingHours: 'Mon–Sat, 9:00 AM – 6:00 PM IST', workDays: [1, 2, 3, 4, 5, 6], shift: [9, 18], maxVisitsPerDay: 3, skills,
  bgCheck: { status: 'verified', date: '2026-04-11', process: 'Third-party identity, address & employment verification' }, contactAlias: `${id.toLowerCase()}@ezit-elite.example`,
})

// Field executives visible to dispatch (member-facing config + additional city staff).
export const ALL_EXECUTIVES: Executive[] = [
  ...EXECUTIVES.filter(e => e.kind !== 'supervisor'),
  extra('PE-DIVYA', 'Divya Rao', 'bengaluru', 4, ['Elderly support', 'Banking']),
  extra('PE-IMRAN', 'Imran Shaikh', 'mumbai', 6, ['Property paperwork', 'Airport assistance']),
  extra('PE-NEHA', 'Neha Bhatt', 'delhi-ncr', 5, ['Hospital coordination', 'KYC']),
]
export const staffExecName = (id?: string) => ALL_EXECUTIVES.find(e => e.id === id)?.name

export const ROLE_LABEL: Record<string, string> = {
  super_admin: 'Enterprise administrator', ops_supervisor: 'City supervisor (dispatch)', finance: 'Finance', compliance: 'Compliance & audit', corporate_admin: 'Corporate sponsor admin',
}

export function createOpsSeed(): OpsState {
  const now = new Date()
  const day = (n: number) => toISODate(addDays(now, n))
  const at = (n: number, h = 10) => { const d = addDays(now, n); d.setHours(h, 0, 0, 0); return d.toISOString() }
  const job = (id: string, memberName: string, service: string, city: CityId, h: number, peId: string | undefined, status: OpsJob['status'], priority: OpsJob['priority'] = 'standard', exception?: string): OpsJob =>
    ({ id, memberName, service, city, date: day(0), start: `${pad(h)}:00`, end: `${pad(h + 2)}:00`, peId, status, priority, slaDue: at(0, h - 1 > 8 ? h - 1 : 9), exception })

  return {
    members: [
      { id: 'OM-1', memberNo: 'EZITE100121', name: 'Arvind Krishnan', planCode: 'ELITE25-NRI', category: 'NRI', city: 'bengaluru', status: 'active', since: day(-410), peId: 'POOL-BLR', hoursUsed: 22, hoursTotal: 30, consultUsed: 4, unpaidINR: 0, email: 'a•••@example.com' },
      { id: 'OM-2', memberNo: 'EZITE100127', name: 'Shalini Menon', planCode: 'ELITE10-NRI', category: 'NRI', city: 'hyderabad', status: 'active', since: day(-300), peId: 'PE-RAHUL', hoursUsed: 9, hoursTotal: 20, consultUsed: 2, unpaidINR: 4720, email: 's•••@example.com' },
      { id: 'OM-3', memberNo: 'EZITE100129', name: 'Rohan Desai', planCode: 'ELITE10-IND', category: 'IND', city: 'mumbai', status: 'active', since: day(-190), peId: 'POOL-MUM', hoursUsed: 26, hoursTotal: 30, consultUsed: 5, unpaidINR: 11800, email: 'r•••@example.com' },
      { id: 'OM-4', memberNo: 'EZITE100131', name: 'Farida Khan', planCode: 'ELITE25-IND', category: 'IND', city: 'delhi-ncr', status: 'active', since: day(-150), peId: 'POOL-DEL', hoursUsed: 6, hoursTotal: 30, consultUsed: 1, unpaidINR: 0, email: 'f•••@example.com' },
      { id: 'OM-5', memberNo: 'EZITC200410', name: 'Karan Malhotra', planCode: 'ELITE1-CORP', category: 'CORP', city: 'bengaluru', status: 'active', since: day(-80), peId: 'PE-DIVYA', corporateId: 'CORP-ACME', hoursUsed: 7, hoursTotal: 15, consultUsed: 1, unpaidINR: 0, email: 'k•••@acme.example' },
      { id: 'OM-6', memberNo: 'EZITC200414', name: 'Priyanka Sen', planCode: 'ELITE1-CORP', category: 'CORP', city: 'mumbai', status: 'pending', since: day(-3), peId: 'PE-IMRAN', corporateId: 'CORP-ACME', hoursUsed: 0, hoursTotal: 15, consultUsed: 0, unpaidINR: 0, email: 'p•••@acme.example' },
      { id: 'OM-7', memberNo: 'EZITE100138', name: 'George Mathew', planCode: 'ELITE10-NRI', category: 'NRI', city: 'hyderabad', status: 'cancellation_requested', since: day(-500), peId: 'PE-ANITA', hoursUsed: 12, hoursTotal: 20, consultUsed: 3, unpaidINR: 2360, email: 'g•••@example.com' },
      { id: 'OM-8', memberNo: 'EZITC200402', name: 'Meera Pillai', planCode: 'ELITE1-CORP', category: 'CORP', city: 'delhi-ncr', status: 'active', since: day(-210), peId: 'PE-NEHA', corporateId: 'CORP-NORTHWIND', hoursUsed: 13, hoursTotal: 15, consultUsed: 4, unpaidINR: 0, email: 'm•••@northwind.example' },
    ],
    corporates: [
      { id: 'CORP-ACME', name: 'Acme Technologies Pvt Ltd (fictional)', contact: 'hr.benefits@acme.example', planCode: 'ELITE1-CORP', seats: 25, contractEnd: day(240), status: 'active',
        roster: [{ id: 'R1', name: 'Karan Malhotra', employeeId: 'ACM-1042', status: 'active' }, { id: 'R2', name: 'Priyanka Sen', employeeId: 'ACM-1188', status: 'pending_approval' }, { id: 'R3', name: 'Vivek Nair', employeeId: 'ACM-0977', status: 'invited' }] },
      { id: 'CORP-NORTHWIND', name: 'Northwind Advisory LLP (fictional)', contact: 'people@northwind.example', planCode: 'ELITE1-CORP', seats: 10, contractEnd: day(95), status: 'active',
        roster: [{ id: 'R4', name: 'Meera Pillai', employeeId: 'NW-031', status: 'active' }] },
    ],
    jobs: [
      job('JOB-501', 'Arvind Krishnan', 'Property inspection & report', 'bengaluru', 10, 'POOL-BLR', 'in_progress'),
      job('JOB-502', 'Shalini Menon', 'Elder wellness visit', 'hyderabad', 11, 'PE-RAHUL', 'assigned'),
      job('JOB-503', 'Rohan Desai', 'Bank KYC & certificates', 'mumbai', 12, undefined, 'unassigned', 'priority'),
      job('JOB-504', 'Farida Khan', 'Doctor visit accompaniment', 'delhi-ncr', 9, 'POOL-DEL', 'exception', 'urgent', 'Start OTP not received — member unreachable for 20 min'),
      job('JOB-505', 'Karan Malhotra', 'Personal Executive visit', 'bengaluru', 15, 'PE-DIVYA', 'assigned'),
      job('JOB-506', 'George Mathew', 'Property tax & mutation paperwork', 'hyderabad', 14, undefined, 'unassigned'),
      job('JOB-507', 'Meera Pillai', 'Airport arrival & departure assistance', 'delhi-ncr', 17, 'PE-NEHA', 'assigned', 'priority'),
      job('JOB-508', 'Rohan Desai', 'Insurance claim filing', 'mumbai', 16, 'POOL-MUM', 'completed'),
    ],
    visitors: [
      { id: 'VIS-301', corporateId: 'CORP-ACME', visitorName: 'Helen Carter', company: 'Acme Inc. (US parent, fictional)', role: 'Chief Operating Officer', city: 'bengaluru', from: day(9), to: day(14),
        engagement: 'dedicated', hours: 40, purpose: 'Board review and campus visits', meetings: 'Daily 9:30 AM leadership meetings, Whitefield campus', requirements: 'Local coordination, airport transfers, evening support', confidentiality: true,
        budgetINR: 90000, quoteINR: 84960, invoiceEntity: 'Acme Technologies Pvt Ltd', status: 'awaiting_budget_approval',
        timeline: [{ id: 'VT1', at: at(-1), actor: 'HR Benefits (Acme)', label: 'Visitor request submitted' }, { id: 'VT2', at: at(-1, 12), actor: 'EZIT corporate desk', label: 'Quote issued — awaiting sponsor budget approval' }] },
    ],
    partners: [
      { id: 'PT-1', name: 'Lending partner A (simulated)', type: 'lending', status: 'active', slaDays: 2, casesOpen: 3, avgTatDays: 1.6, credentialsVerified: true, payoutReconciled: true },
      { id: 'PT-2', name: 'Asset-tracing partner (simulated)', type: 'asset_tracing', status: 'active', slaDays: 30, casesOpen: 5, avgTatDays: 26, credentialsVerified: true, payoutReconciled: false },
      { id: 'PT-3', name: 'Advocate panel — Hyderabad (simulated)', type: 'legal', status: 'active', slaDays: 7, casesOpen: 8, avgTatDays: 5.2, credentialsVerified: true, payoutReconciled: true },
      { id: 'PT-4', name: 'Claims desk partner (simulated)', type: 'insurance', status: 'onboarding', slaDays: 14, casesOpen: 0, avgTatDays: 0, credentialsVerified: false, payoutReconciled: false },
    ],
    configChanges: [
      { id: 'CC-11', area: 'benefit', target: 'Elite 10 IND', field: 'Executive hours per benefit year', from: '30', to: '25', reason: 'Align with draft commercial model v0.4', effectiveFrom: day(30), proposedBy: 'finance', at: at(-2), status: 'pending' },
      { id: 'CC-10', area: 'policy', target: 'Booking', field: 'Free cancellation window (hours)', from: '24', to: '12', reason: 'Ops feedback on late cancellations', effectiveFrom: day(14), proposedBy: 'ops_supervisor', at: at(-5), status: 'pending' },
      { id: 'CC-09', area: 'catalogue', target: 'Airport assistance', field: 'Flat fee (INR)', from: '2800', to: '3000', reason: 'Airport meet-and-assist rate revision', effectiveFrom: day(-20), proposedBy: 'finance', at: at(-25), status: 'approved', decidedBy: 'super_admin', decidedAt: at(-24) },
    ],
    staff: [
      { id: 'ST-1', name: 'Aditi Kapoor', role: 'super_admin', status: 'active', mfa: true, lastLogin: at(0, 9) },
      { id: 'ST-2', name: 'Farah Siddiqui', role: 'ops_supervisor', city: 'hyderabad', status: 'active', mfa: true, lastLogin: at(0, 8) },
      { id: 'ST-3', name: 'Suresh Iyer', role: 'ops_supervisor', city: 'bengaluru', status: 'active', mfa: true, lastLogin: at(-1, 18) },
      { id: 'ST-4', name: 'Pooja Rao', role: 'finance', status: 'active', mfa: true, lastLogin: at(-1, 17) },
      { id: 'ST-5', name: 'Daniel Fernandes', role: 'compliance', status: 'active', mfa: true, lastLogin: at(-3, 11) },
      { id: 'ST-6', name: 'HR Benefits (Acme)', role: 'corporate_admin', status: 'active', mfa: false, lastLogin: at(-1, 10) },
    ],
    audit: [
      { id: 'AU-1', at: at(-1, 9), actor: 'Farah Siddiqui', role: 'ops_supervisor', action: 'Reassigned job', entity: 'JOB-498', detail: 'Rahul Menon → Anita Sharma · reason: language preference · member notified' },
      { id: 'AU-2', at: at(-2, 15), actor: 'Pooja Rao', role: 'finance', action: 'Proposed config change', entity: 'CC-11', detail: 'Elite 10 IND hours 30 → 25' },
      { id: 'AU-3', at: at(-3, 11), actor: 'Daniel Fernandes', role: 'compliance', action: 'Exported audit log', entity: 'Audit', detail: 'Purpose: quarterly review · scope: document access · expires in 7 days' },
    ],
    enquiries: [
      { id: 'ENQ-41', kind: 'invite', name: 'Kavya Reddy', email: 'kavya.r@example.com', phone: '+44 7700 900123', city: 'hyderabad', interest: 'Elite 10 NRI', at: at(-1, 20), status: 'new' },
      { id: 'ENQ-40', kind: 'corporate', name: 'Sanjay Gupta', email: 'sanjay@contoso.example', phone: '+91 98100 00000', company: 'Contoso Labs (fictional)', message: '40 senior leaders across Delhi and Mumbai', at: at(-4, 11), status: 'contacted' },
    ],
    execStatus: Object.fromEntries(ALL_EXECUTIVES.map(e => [e.id, e.id === 'PE-NEHA' ? 'available' : e.id === 'POOL-MUM' ? 'available' : 'available'])),
    catalogueDisabled: [],
    settings: { sessionTimeoutMin: 30, retentionDays: 365, otpTtlSec: 300, maintenanceBanner: false, aiAssistantEnabled: true },
  }
}
