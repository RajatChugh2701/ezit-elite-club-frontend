// PE portal data: types, status rules and seed. Standalone from the member demo store so the PE sees a
// realistic multi-member caseload. Dates are generated relative to "today" so the demo never goes stale.

import { addDays, dateTime, toISODate } from '../../lib/format'

export type BookingStatus =
  | 'pending_approval' | 'assigned' | 'on_the_way' | 'reached' | 'otp_verified' | 'in_progress'
  | 'awaiting_confirmation' | 'completed' | 'on_hold' | 'cancelled' | 'rejected'
export type Mode = 'visit' | 'call'
export type PayStatus = 'paid' | 'unpaid' | 'pending' | 'partially_paid'
export type EventKey = BookingStatus | 'created' | 'approved'

export interface Person { id: string; name: string; kind: 'family' | 'delegate'; relationship: string; phone: string; scope?: string; notes?: string }
export interface Member {
  id: string; memberNo: string; name: string; phone: string; email: string; city: string; plan: string; status: 'active' | 'cancellation_requested'
  validTill: string; anniversary: string; address: string; language: string; preferences: string; photo?: string; people: Person[]
}
export interface BookingEvent { key: EventKey; at: string; by: string; note?: string }
export interface Booking {
  id: string; memberId: string; beneficiaryId: string; serviceName: string; serviceType: string; mode: Mode; description: string
  date: string; start: string; end: string; location: string; address: string; instructions: string; documents: string[]
  status: BookingStatus; createdAt: string; assignedAt?: string
  payment: { total: number; covered: number; paid: number; status: PayStatus; method?: string }
  otp?: { issuedAt: string; attempts: number }
  startedAt?: string; submittedAt?: string; confirmedAt?: string
  completion?: { notes: string; expense?: { label: string; amount: number }; evidence?: string }
  issue?: string
  events: BookingEvent[]
}
export interface PENotification { id: string; type: string; title: string; body: string; at: string; read: boolean; bookingId?: string }
export interface Issue { id: string; category: string; bookingId?: string; description: string; at: string; status: 'open' | 'resolved' }
export interface PEProfile {
  peId: string; name: string; email: string; phone: string; city: string; serviceArea: string; role: string
  languages: string; workingHours: string; supervisor: string; bgCheckDate: string; photo?: string
}
export interface PEState {
  session: { loggedIn: boolean }
  profile: PEProfile; members: Member[]; bookings: Booking[]; notifications: PENotification[]; issues: Issue[]
}

export const DEMO_CREDENTIALS = { peId: 'PE1001', password: 'Demo@123' }
export const SERVICE_OTP = '123456' // prototype: the code the member/beneficiary "reads out"
export const OTP_TTL_MIN = 10
export const OTP_MAX_ATTEMPTS = 5
export const SUPPORT = { desk: '+91 40 4000 1234', email: 'ops.hyd@ezit-elite.example', supervisor: 'Farah Siddiqui', supervisorPhone: '+91 98490 11223' }

export const STATUS_META: Record<BookingStatus, { label: string; tone: 'gold' | 'green' | 'red' | 'amber' | 'blue' | 'neutral' }> = {
  pending_approval: { label: 'Pending Admin Approval', tone: 'amber' },
  assigned: { label: 'Approved & Assigned', tone: 'gold' },
  on_the_way: { label: 'On the Way', tone: 'blue' },
  reached: { label: 'Reached', tone: 'blue' },
  otp_verified: { label: 'OTP Verified', tone: 'blue' },
  in_progress: { label: 'Service In Progress', tone: 'blue' },
  awaiting_confirmation: { label: 'Awaiting Member Confirmation', tone: 'amber' },
  completed: { label: 'Completed', tone: 'green' },
  on_hold: { label: 'On Hold — Issue Raised', tone: 'red' },
  cancelled: { label: 'Cancelled', tone: 'neutral' },
  rejected: { label: 'Rejected by Admin', tone: 'red' },
}
export const PAY_META: Record<PayStatus, { label: string; tone: 'green' | 'amber' | 'red' | 'blue' }> = {
  paid: { label: 'Paid', tone: 'green' }, unpaid: { label: 'Unpaid', tone: 'red' }, pending: { label: 'Pending', tone: 'amber' }, partially_paid: { label: 'Partially Paid', tone: 'blue' },
}
export const EVENT_LABEL: Record<EventKey, string> = {
  created: 'Booking created', pending_approval: 'Sent for Admin approval', approved: 'Admin approved', assigned: 'PE assigned',
  on_the_way: 'PE on the way', reached: 'PE reached', otp_verified: 'OTP verified', in_progress: 'Service started',
  awaiting_confirmation: 'Service completed by PE', completed: 'Member confirmed · Booking completed',
  on_hold: 'Member raised an issue', cancelled: 'Booking cancelled', rejected: 'Rejected by Admin',
}

// Controlled workflow. Phone consultations have no travel or doorstep OTP (identity is confirmed on the call).
export const FLOW: Record<Mode, BookingStatus[]> = {
  visit: ['assigned', 'on_the_way', 'reached', 'otp_verified', 'in_progress', 'awaiting_confirmation', 'completed'],
  call: ['assigned', 'in_progress', 'awaiting_confirmation', 'completed'],
}
export const TIMELINE: Record<Mode, EventKey[]> = {
  visit: ['created', 'approved', 'assigned', 'on_the_way', 'reached', 'otp_verified', 'in_progress', 'awaiting_confirmation', 'completed'],
  call: ['created', 'approved', 'assigned', 'in_progress', 'awaiting_confirmation', 'completed'],
}
export const nextStatus = (b: Booking): BookingStatus | undefined => {
  if (b.status === 'on_hold') return 'in_progress'
  const f = FLOW[b.mode]
  const i = f.indexOf(b.status)
  return i >= 0 && i < f.length - 1 ? f[i + 1] : undefined
}
export const ACTIVE: BookingStatus[] = ['on_the_way', 'reached', 'otp_verified', 'in_progress', 'on_hold']
export const payable = (b: Booking) => b.payment.total - b.payment.covered
export const outstanding = (b: Booking) => Math.max(0, payable(b) - b.payment.paid)

// ---------- Seed ----------
const T = (offset: number) => toISODate(addDays(new Date(), offset))
const at = (date: string, time: string, minsDelta = 0) => new Date(dateTime(date, time).getTime() + minsDelta * 60000).toISOString()

const MEMBERS: Member[] = [
  { id: 'M1', memberNo: 'EZITE100134', name: 'Ravi Teja', phone: '+91 98480 22134', email: 'ravi.teja@example.in', city: 'Hyderabad', plan: 'Elite 10 IND', status: 'active', validTill: '2036-02-11', anniversary: '12 Feb', address: 'Plot 42, Road No. 10, Jubilee Hills, Hyderabad 500033', language: 'Telugu, English', preferences: 'Prefers WhatsApp updates. Mother is hard of hearing — speak slowly and face her.', photo: '/member-ravi.jpg',
    people: [
      { id: 'F1', name: 'Lakshmi Teja', kind: 'family', relationship: 'Mother', phone: '+91 98480 55120', notes: 'Diabetic; carries insulin kit. Uses a walking stick.' },
      { id: 'D1', name: 'Kiran Rao', kind: 'delegate', relationship: 'Brother-in-law', phone: '+91 99890 44102', scope: 'Hospital visits, OTP approval' },
    ] },
  { id: 'M2', memberNo: 'EZITN200418', name: 'Priya Raman', phone: '+971 50 214 7781', email: 'priya.raman@example.ae', city: 'Dubai (parents in Hyderabad)', plan: 'Elite 25 NRI', status: 'active', validTill: '2049-06-30', anniversary: '1 Jul', address: 'Flat 7B, Banjara Residency, Road No. 3, Banjara Hills, Hyderabad 500034', language: 'Tamil, English', preferences: 'Call the member only between 7–10 PM IST (Dubai). Father handles bank matters.',
    people: [
      { id: 'F2', name: 'Sundar Raman', kind: 'family', relationship: 'Father', phone: '+91 94400 31877', notes: 'Retired banker, 78. Prefers Tamil or English.' },
      { id: 'F3', name: 'Meenakshi Raman', kind: 'family', relationship: 'Mother', phone: '+91 94400 31878', notes: 'Cardiac patient — avoid long waits.' },
      { id: 'D2', name: 'Arjun Raman', kind: 'delegate', relationship: 'Cousin', phone: '+91 90000 66214', scope: 'OTP approval, document handover' },
    ] },
  { id: 'M3', memberNo: 'EZITC300077', name: 'Vikram Malhotra', phone: '+91 98110 70077', email: 'vikram.m@northwind-corp.example', city: 'Hyderabad', plan: 'Elite 1 CORP IND', status: 'active', validTill: '2027-03-31', anniversary: '1 Apr', address: 'Northwind Towers, Financial District, Nanakramguda, Hyderabad 500032', language: 'Hindi, English', preferences: 'Corporate-sponsored. Visiting executives arrive via RGIA; confidentiality required.', people: [] },
  { id: 'M4', memberNo: 'EZITE100221', name: 'Sneha Reddy', phone: '+91 99496 21188', email: 'sneha.reddy@example.in', city: 'Hyderabad', plan: 'Elite 10 IND', status: 'active', validTill: '2035-08-19', anniversary: '20 Aug', address: 'Villa 18, Aparna Serene, Kondapur, Hyderabad 500084', language: 'Telugu, English', preferences: 'Gate pass needed — call security desk on arrival.',
    people: [{ id: 'F4', name: 'Aditya Reddy', kind: 'family', relationship: 'Son', phone: '+91 79950 12098', notes: 'College student; available after 4 PM.' }] },
  { id: 'M5', memberNo: 'EZITN200302', name: 'Farhan Qureshi', phone: '+44 7700 900412', email: 'farhan.q@example.co.uk', city: 'London (property in Hyderabad)', plan: 'Elite 10 NRI', status: 'active', validTill: '2034-11-04', anniversary: '5 Nov', address: 'H.No. 8-2-293, Road No. 12, Banjara Hills, Hyderabad 500034', language: 'Urdu, English', preferences: 'Brother Imran is the on-ground contact for property matters.',
    people: [{ id: 'D3', name: 'Imran Qureshi', kind: 'delegate', relationship: 'Brother', phone: '+91 98665 43021', scope: 'Property services, consultations, OTP approval' }] },
  { id: 'M6', memberNo: 'EZITE100355', name: 'Kavya Nair', phone: '+91 97010 35512', email: 'kavya.nair@example.in', city: 'Hyderabad', plan: 'Elite 25 IND', status: 'active', validTill: '2050-01-14', anniversary: '15 Jan', address: 'Flat 1204, My Home Bhooja, Kondapur, Hyderabad 500081', language: 'Malayalam, English', preferences: 'Works from home Tue/Thu. Prefers email summaries.', people: [] },
  { id: 'M7', memberNo: 'EZITE100198', name: 'Rajesh Gupta', phone: '+91 98850 19821', email: 'rajesh.gupta@example.in', city: 'Hyderabad', plan: 'Elite 10 IND', status: 'cancellation_requested', validTill: '2033-05-09', anniversary: '10 May', address: 'Plot 7, Sector 2, Kokapet, Hyderabad 500075', language: 'Hindi, English', preferences: 'Cancellation under review — continue scheduled services only.', people: [] },
  { id: 'M8', memberNo: 'EZITN200511', name: 'Ananya Iyer', phone: '+65 8123 4471', email: 'ananya.iyer@example.sg', city: 'Singapore (property in Hyderabad)', plan: 'Elite 25 NRI', status: 'active', validTill: '2051-09-01', anniversary: '2 Sep', address: 'Flat 302, Lodha Meridian, Kukatpally, Hyderabad 500072', language: 'Tamil, English', preferences: 'Send scanned copies to the vault before handing originals to the lawyer.', people: [] },
]

type SeedB = Omit<Booking, 'events' | 'createdAt' | 'assignedAt'> & { createdDaysAgo: number }

function withEvents(b: SeedB): Booking {
  const { createdDaysAgo, ...rest } = b
  const created = at(T(-createdDaysAgo), '10:15')
  const events: BookingEvent[] = [{ key: 'created', at: created, by: 'Member' }]
  const plus = (iso: string, m: number) => new Date(new Date(iso).getTime() + m * 60000).toISOString()
  let assignedAt: string | undefined
  if (b.status === 'rejected') events.push({ key: 'rejected', at: plus(created, 90), by: 'Admin', note: 'Outside service scope' })
  if (!['pending_approval', 'rejected'].includes(b.status)) {
    assignedAt = plus(created, 75)
    events.push({ key: 'approved', at: plus(created, 70), by: 'Admin · Farah Siddiqui' }, { key: 'assigned', at: assignedAt, by: 'Admin · Farah Siddiqui', note: 'Assigned to Anita Sharma' })
  }
  if (b.status === 'cancelled') events.push({ key: 'cancelled', at: plus(created, 600), by: 'Member', note: 'Member cancelled — travel plans changed' })
  const flow = FLOW[b.mode]
  const upto = flow.indexOf(b.status === 'on_hold' ? 'awaiting_confirmation' : b.status)
  flow.slice(1, upto + 1).forEach((k, i) => {
    const when = k === 'completed' ? b.confirmedAt! : k === 'awaiting_confirmation' ? b.submittedAt! : k === 'in_progress' ? b.startedAt! : at(b.date, b.start, -45 + i * 15)
    events.push({ key: k, at: when, by: k === 'completed' ? 'Member' : 'Anita Sharma (PE)' })
  })
  return { ...rest, createdAt: created, assignedAt, events }
}

function seedBookings(): Booking[] {
  const today = T(0)
  const list: SeedB[] = [
    { id: 'BK-24031', memberId: 'M1', beneficiaryId: 'F1', serviceName: 'Hospital visit — diabetology review', serviceType: 'Hospital Visit', mode: 'visit', description: 'Accompany Mrs. Lakshmi Teja for her quarterly diabetology review, handle registration, billing desk and pharmacy pickup.', date: today, start: '09:30', end: '11:30', location: 'Apollo Hospitals, Jubilee Hills', address: 'Road No. 72, Film Nagar, Jubilee Hills, Hyderabad 500033', instructions: 'Pick up from home at 09:15. Carry previous HbA1c report. Collect pharmacy order before leaving.', documents: ['Previous HbA1c report (vault)', 'Insurance card copy'], status: 'in_progress', startedAt: at(today, '09:42'), payment: { total: 2400, covered: 2400, paid: 0, status: 'paid', method: 'Membership hours' }, createdDaysAgo: 4 },
    { id: 'BK-24032', memberId: 'M2', beneficiaryId: 'F2', serviceName: 'Bank KYC update assistance', serviceType: 'Direct Meet / Personal Visit', mode: 'visit', description: 'Assist Mr. Sundar Raman with re-KYC at the home branch and submit the nominee update form.', date: today, start: '11:00', end: '12:30', location: 'SBI, Banjara Hills branch', address: 'Road No. 1, Banjara Hills, Hyderabad 500034', instructions: 'Meet Mr. Raman at home first, then go together. Branch manager Mr. Prasad is expecting him.', documents: ['Aadhaar copy', 'PAN copy', 'Nominee form (pre-filled)'], status: 'on_the_way', payment: { total: 3500, covered: 2000, paid: 0, status: 'pending', method: 'Postpaid account' }, createdDaysAgo: 3 },
    { id: 'BK-24033', memberId: 'M4', beneficiaryId: 'M4', serviceName: 'Property document collection', serviceType: 'Document Collection', mode: 'visit', description: 'Collect sale-deed originals and encumbrance certificate from the member and hand them to the empanelled lawyer.', date: today, start: '14:00', end: '15:30', location: 'Member residence, Kondapur', address: 'Villa 18, Aparna Serene, Kondapur, Hyderabad 500084', instructions: 'Count and list each page in front of the member. Use the sealed document pouch.', documents: ['Document handover checklist'], status: 'assigned', payment: { total: 1800, covered: 1800, paid: 0, status: 'paid', method: 'Membership hours' }, createdDaysAgo: 2 },
    { id: 'BK-24034', memberId: 'M5', beneficiaryId: 'D3', serviceName: 'Property tax arrears review call', serviceType: 'Phone Consultation', mode: 'call', description: 'Walk Mr. Imran Qureshi (delegate) through the GHMC property-tax arrears notice and next steps.', date: today, start: '16:30', end: '17:00', location: 'Phone call', address: 'Phone consultation — no visit', instructions: 'Confirm delegate identity using his registered mobile before discussing amounts.', documents: ['GHMC arrears notice (vault)'], status: 'assigned', payment: { total: 1500, covered: 1500, paid: 0, status: 'paid', method: 'Consultation credit' }, createdDaysAgo: 1 },
    { id: 'BK-24030', memberId: 'M6', beneficiaryId: 'M6', serviceName: 'Passport renewal document assistance', serviceType: 'Direct Meet / Personal Visit', mode: 'visit', description: 'Verify the passport renewal checklist, attest copies and book the PSK appointment.', date: today, start: '07:45', end: '09:00', location: 'Member residence, Kondapur', address: 'Flat 1204, My Home Bhooja, Kondapur, Hyderabad 500081', instructions: 'Member leaves for work at 9:15 sharp.', documents: ['Passport renewal checklist'], status: 'awaiting_confirmation', startedAt: at(today, '07:52'), submittedAt: at(today, '08:58'), completion: { notes: 'Checklist verified, 6 copies self-attested. PSK appointment booked for next Monday 10:30 AM.', expense: { label: 'Photocopies & attestation', amount: 120 } }, payment: { total: 4500, covered: 3000, paid: 500, status: 'partially_paid', method: 'UPI' }, createdDaysAgo: 5 },
    { id: 'BK-24040', memberId: 'M1', beneficiaryId: 'M1', serviceName: 'Airport drop — RGIA departures', serviceType: 'Airport Pickup / Drop', mode: 'visit', description: 'Escort Mr. Ravi Teja to Rajiv Gandhi International Airport and assist with check-in for an early flight.', date: T(1), start: '05:30', end: '07:30', location: 'Jubilee Hills → RGIA', address: 'Plot 42, Road No. 10, Jubilee Hills, Hyderabad 500033', instructions: 'Flight 6E 5214 departs 08:10. Confirm the cab at 05:00.', documents: [], status: 'assigned', payment: { total: 3200, covered: 3200, paid: 0, status: 'paid', method: 'Membership hours' }, createdDaysAgo: 2 },
    { id: 'BK-24041', memberId: 'M8', beneficiaryId: 'M8', serviceName: 'Rental agreement document collection', serviceType: 'Document Collection', mode: 'visit', description: 'Collect the signed rental agreement and security-deposit receipt from the tenant at the member’s flat.', date: T(3), start: '11:00', end: '12:00', location: 'Lodha Meridian, Kukatpally', address: 'Flat 302, Lodha Meridian, Kukatpally, Hyderabad 500072', instructions: 'Scan both documents to the vault before handing originals to the lawyer.', documents: ['Rental agreement draft (vault)'], status: 'assigned', payment: { total: 3500, covered: 1500, paid: 0, status: 'unpaid', method: 'Postpaid account' }, createdDaysAgo: 3 },
    { id: 'BK-24045', memberId: 'M2', beneficiaryId: 'F3', serviceName: 'Hospital visit — cardiology follow-up', serviceType: 'Hospital Visit', mode: 'visit', description: 'Accompany Mrs. Meenakshi Raman to her cardiology follow-up and brief the member by phone afterwards.', date: T(2), start: '10:00', end: '12:30', location: 'KIMS Hospitals, Secunderabad', address: 'Minister Road, Krishna Nagar Colony, Secunderabad 500003', instructions: 'Wheelchair at entrance. Carry ECG reports.', documents: ['ECG reports'], status: 'pending_approval', payment: { total: 3000, covered: 3000, paid: 0, status: 'pending', method: 'Membership hours' }, createdDaysAgo: 0 },
    { id: 'BK-24046', memberId: 'M3', beneficiaryId: 'M3', serviceName: 'Visiting executive airport pickup', serviceType: 'Airport Pickup / Drop', mode: 'visit', description: 'Receive a visiting Northwind executive at RGIA arrivals and escort them to the Financial District office.', date: T(4), start: '18:00', end: '20:00', location: 'RGIA arrivals → Financial District', address: 'Rajiv Gandhi International Airport, Shamshabad, Hyderabad 500409', instructions: 'Name board: “Northwind — Ms. Clara Weiss”. Confidential itinerary.', documents: [], status: 'pending_approval', payment: { total: 5500, covered: 0, paid: 0, status: 'pending', method: 'Corporate invoice' }, createdDaysAgo: 0 },
    { id: 'BK-24020', memberId: 'M1', beneficiaryId: 'F1', serviceName: 'Succession planning consultation', serviceType: 'Phone Consultation', mode: 'call', description: 'Introductory call on will drafting and nominee updates for Mrs. Lakshmi Teja.', date: T(-3), start: '10:00', end: '10:45', location: 'Phone call', address: 'Phone consultation — no visit', instructions: 'Member joins as a listener.', documents: [], status: 'completed', startedAt: at(T(-3), '10:02'), submittedAt: at(T(-3), '10:44'), confirmedAt: at(T(-3), '11:30'), completion: { notes: 'Explained will vs. nomination. Member to share property list; expert session to be booked.' }, payment: { total: 2000, covered: 2000, paid: 0, status: 'paid', method: 'Consultation credit' }, createdDaysAgo: 8 },
    { id: 'BK-24018', memberId: 'M7', beneficiaryId: 'M7', serviceName: 'Plot inspection & photo report', serviceType: 'Property Inspection', mode: 'visit', description: 'Inspect the boundary wall and encroachment status of the Kokapet plot and share a photo report.', date: T(-6), start: '15:00', end: '17:00', location: 'Kokapet plot', address: 'Plot 7, Sector 2, Kokapet, Hyderabad 500075', instructions: 'Neighbour Mr. Sharma has the gate key.', documents: ['Plot layout plan'], status: 'completed', startedAt: at(T(-6), '15:10'), submittedAt: at(T(-6), '16:55'), confirmedAt: at(T(-5), '09:20'), completion: { notes: 'Boundary intact on three sides; minor damage on the east wall. 24 photos uploaded.', evidence: 'kokapet-inspection.pdf' }, payment: { total: 4000, covered: 1500, paid: 0, status: 'unpaid', method: 'Postpaid account' }, createdDaysAgo: 10 },
    { id: 'BK-24012', memberId: 'M4', beneficiaryId: 'F4', serviceName: 'Certificate attestation collection', serviceType: 'Document Collection', mode: 'visit', description: 'Collect college certificates for attestation and return them after the notary visit.', date: T(-10), start: '16:30', end: '18:00', location: 'Member residence, Kondapur', address: 'Villa 18, Aparna Serene, Kondapur, Hyderabad 500084', instructions: 'Aditya is available after 4 PM.', documents: [], status: 'completed', startedAt: at(T(-10), '16:35'), submittedAt: at(T(-10), '17:50'), confirmedAt: at(T(-10), '19:05'), completion: { notes: 'Five certificates notarised and returned to Aditya. Receipt shared.' }, payment: { total: 2600, covered: 1800, paid: 800, status: 'paid', method: 'UPI' }, createdDaysAgo: 14 },
    { id: 'BK-24025', memberId: 'M5', beneficiaryId: 'D3', serviceName: 'Tenant move-out inspection', serviceType: 'Property Inspection', mode: 'visit', description: 'Inspect the Banjara Hills house at tenant move-out and record meter readings.', date: T(-1), start: '12:00', end: '13:30', location: 'Banjara Hills house', address: 'H.No. 8-2-293, Road No. 12, Banjara Hills, Hyderabad 500034', instructions: 'Imran will meet you at the gate.', documents: [], status: 'cancelled', payment: { total: 2500, covered: 2500, paid: 0, status: 'paid', method: 'Membership hours' }, createdDaysAgo: 6 },
  ]
  return list.map(withEvents)
}

export function seed(): PEState {
  const ago = (h: number) => new Date(Date.now() - h * 3600000).toISOString()
  return {
    session: { loggedIn: false },
    profile: { peId: 'PE1001', name: 'Anita Sharma', email: 'anita.sharma@ezit-elite.example', phone: '+91 98490 45678', city: 'Hyderabad', serviceArea: 'Hyderabad West — Jubilee Hills, Banjara Hills, Kondapur, Gachibowli', role: 'Personal Executive', languages: 'English, Hindi, Telugu', workingHours: 'Mon–Sat, 9:00 AM – 6:00 PM IST', supervisor: 'Farah Siddiqui (City Supervisor)', bgCheckDate: '2026-01-14', photo: '/pe-anita.jpg' },
    members: MEMBERS,
    bookings: seedBookings(),
    notifications: [
      { id: 'N1', type: 'assigned', title: 'New booking assigned', body: 'BK-24033 · Property document collection for Sneha Reddy, today 2:00 PM.', at: ago(2), read: false, bookingId: 'BK-24033' },
      { id: 'N2', type: 'approved', title: 'Booking approved', body: 'BK-24040 · Airport drop for Ravi Teja approved and assigned to you.', at: ago(5), read: false, bookingId: 'BK-24040' },
      { id: 'N3', type: 'reminder', title: 'Upcoming booking reminder', body: 'BK-24040 · RGIA drop tomorrow at 5:30 AM. Confirm the cab by 5:00 AM.', at: ago(1), read: false, bookingId: 'BK-24040' },
      { id: 'N4', type: 'rescheduled', title: 'Booking rescheduled', body: 'BK-24041 · Moved by the member to a later date at 11:00 AM.', at: ago(20), read: false, bookingId: 'BK-24041' },
      { id: 'N5', type: 'cancelled', title: 'Booking cancelled', body: 'BK-24025 · Tenant move-out inspection cancelled by the member.', at: ago(26), read: true, bookingId: 'BK-24025' },
      { id: 'N6', type: 'confirmed', title: 'Member confirmation received', body: 'BK-24020 · Ravi Teja confirmed the succession planning consultation.', at: ago(70), read: true, bookingId: 'BK-24020' },
      { id: 'N7', type: 'payment', title: 'Payment status updated', body: 'BK-24012 · Additional ₹800 received via UPI. Marked Paid.', at: ago(200), read: true, bookingId: 'BK-24012' },
    ],
    issues: [{ id: 'ISS-1007', category: 'Member unavailable', bookingId: 'BK-24025', description: 'Delegate did not answer at the gate for 20 minutes on an earlier visit; supervisor informed.', at: ago(150), status: 'resolved' }],
  }
}

