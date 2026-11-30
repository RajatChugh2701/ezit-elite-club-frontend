// One store for every PE screen, persisted to localStorage, so a status change shows up everywhere at once.
import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { nowISO, toISODate } from '../../lib/format'
import {
  DEMO_CREDENTIALS, nextStatus, OTP_MAX_ATTEMPTS, OTP_TTL_MIN, seed, SERVICE_OTP,
  type Booking, type BookingStatus, type EventKey, type Issue, type PEProfile, type PEState,
} from './peData'

type Result = { ok: true } | { ok: false; error: string }
const KEY = 'ezit-pe-portal-v1'
const ME = 'Anita Sharma (PE)'

function load(): PEState {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw) } catch { /* ignore */ }
  return seed()
}

function makeActions(mut: (fn: (s: PEState) => Result | void) => Result) {
  const find = (s: PEState, id: string) => s.bookings.find(b => b.id === id)
  const log = (b: Booking, key: EventKey, by = ME, note?: string) => b.events.push({ key, at: nowISO(), by, note })
  const notify = (s: PEState, type: string, title: string, body: string, bookingId?: string) =>
    s.notifications.unshift({ id: `N${Date.now()}`, type, title, body, at: nowISO(), read: false, bookingId })
  const fail = (error: string): Result => ({ ok: false, error })

  return {
    login(peId: string, password: string): Result {
      if (peId.trim().toUpperCase() !== DEMO_CREDENTIALS.peId || password !== DEMO_CREDENTIALS.password) return fail('Incorrect PE ID or password.')
      return mut(s => { s.session.loggedIn = true })
    },
    logout: () => mut(s => { s.session.loggedIn = false }),
    reset: () => mut(s => { Object.assign(s, seed(), { session: { loggedIn: true } }) }),

    // Prototype simulations of other actors (Admin, member). Clearly labelled in the UI.
    adminDecide(id: string, approve: boolean): Result {
      return mut(s => {
        const b = find(s, id)
        if (!b || b.status !== 'pending_approval') return fail('Only bookings pending Admin approval can be decided.')
        if (approve) {
          log(b, 'approved', 'Admin (simulated)'); log(b, 'assigned', 'Admin (simulated)', 'Assigned to Anita Sharma')
          b.status = 'assigned'; b.assignedAt = nowISO()
          notify(s, 'assigned', 'New booking assigned', `${b.id} · ${b.serviceName} approved by Admin and assigned to you.`, b.id)
        } else {
          log(b, 'rejected', 'Admin (simulated)', 'Rejected during review'); b.status = 'rejected'
          notify(s, 'cancelled', 'Booking rejected by Admin', `${b.id} · ${b.serviceName} will not go ahead.`, b.id)
        }
      })
    },
    memberConfirm(id: string): Result {
      return mut(s => {
        const b = find(s, id)
        if (!b || b.status !== 'awaiting_confirmation') return fail('Only services awaiting confirmation can be confirmed.')
        b.status = 'completed'; b.confirmedAt = nowISO(); log(b, 'completed', 'Member (simulated)')
        notify(s, 'confirmed', 'Member confirmation received', `${b.id} · ${b.serviceName} is now complete.`, b.id)
      })
    },
    memberRaiseIssue(id: string, reason: string): Result {
      if (reason.trim().length < 5) return fail('Describe the issue the member raised.')
      return mut(s => {
        const b = find(s, id)
        if (!b || b.status !== 'awaiting_confirmation') return fail('Issues can only be raised while confirmation is pending.')
        b.status = 'on_hold'; b.issue = reason.trim(); log(b, 'on_hold', 'Member (simulated)', reason.trim())
        notify(s, 'issue', 'Member raised an issue', `${b.id} · “${reason.trim()}”. Resolve and resubmit.`, b.id)
      })
    },

    /** PE-driven step along the controlled workflow. OTP and member confirmation have their own actions. */
    advance(id: string, to: BookingStatus, completion?: Booking['completion']): Result {
      return mut(s => {
        const b = find(s, id)
        if (!b) return fail('Booking not found.')
        if (nextStatus(b) !== to || to === 'otp_verified' || to === 'completed') return fail('That action isn’t allowed at this stage.')
        if (to === 'on_the_way' && b.date !== toISODate(new Date())) return fail('You can start the journey only on the booking date.')
        if (to === 'awaiting_confirmation') {
          if (!completion || completion.notes.trim().length < 10) return fail('Add completion notes (at least 10 characters).')
          b.completion = completion; b.submittedAt = nowISO()
        }
        if (to === 'reached') b.otp = { issuedAt: nowISO(), attempts: 0 }
        if (to === 'in_progress') { if (b.status === 'on_hold') b.issue = undefined; else b.startedAt = nowISO() }
        b.status = to; log(b, to, ME, to === 'in_progress' && b.events.some(e => e.key === 'on_hold') ? 'Resumed to resolve member issue' : undefined)
      })
    },
    verifyOtp(id: string, code: string): Result {
      let r: Result = { ok: true }
      mut(s => {
        const b = find(s, id)
        if (!b || b.status !== 'reached' || !b.otp) { r = fail('OTP can only be verified after you mark arrival.'); return r }
        if (Date.now() - new Date(b.otp.issuedAt).getTime() > OTP_TTL_MIN * 60000) { r = fail('This OTP has expired. Ask for a new code with “Resend OTP”.'); return r }
        if (b.otp.attempts >= OTP_MAX_ATTEMPTS) { r = fail('Too many incorrect attempts. Resend a new OTP.'); return r }
        if (code !== SERVICE_OTP) {
          b.otp.attempts++ // persisted even on failure: attempts are rate-limited
          const left = OTP_MAX_ATTEMPTS - b.otp.attempts
          r = fail(left ? `Incorrect OTP. ${left} attempt${left > 1 ? 's' : ''} left.` : 'Too many incorrect attempts. Resend a new OTP.')
          return
        }
        b.status = 'otp_verified'; b.otp = undefined; log(b, 'otp_verified')
      })
      return r
    },
    resendOtp: (id: string) => mut(s => { const b = find(s, id); if (!b || b.status !== 'reached') return fail('No OTP to resend.'); b.otp = { issuedAt: nowISO(), attempts: 0 } }),
    expireOtp: (id: string) => mut(s => { const b = find(s, id); if (b?.otp) b.otp.issuedAt = new Date(Date.now() - (OTP_TTL_MIN + 1) * 60000).toISOString() }),

    markRead: (id: string) => mut(s => { const n = s.notifications.find(x => x.id === id); if (n) n.read = true }),
    markAllRead: () => mut(s => { s.notifications.forEach(n => { n.read = true }) }),
    saveProfile: (p: PEProfile) => mut(s => { s.profile = p }),
    raiseIssue: (i: Omit<Issue, 'id' | 'at' | 'status'>): Result => {
      if (!i.category) return fail('Choose a category.')
      if (i.description.trim().length < 10) return fail('Describe the issue in at least 10 characters.')
      return mut(s => { s.issues.unshift({ ...i, description: i.description.trim(), id: `ISS-${1008 + s.issues.length}`, at: nowISO(), status: 'open' }) })
    },
  }
}

type Ctx = { state: PEState; actions: ReturnType<typeof makeActions> }
const PECtx = createContext<Ctx | null>(null)

export function PEStoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<PEState>(load)
  const ref = useRef(state)
  const actions = useMemo(() => makeActions(fn => {
    const s = structuredClone(ref.current)
    const r = fn(s) ?? { ok: true as const }
    ref.current = s // keep partial writes (e.g. OTP attempt count) even when the action reports an error
    setState(s)
    try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* ignore */ }
    return r
  }), [])
  return <PECtx.Provider value={{ state, actions }}>{children}</PECtx.Provider>
}

export function usePE() {
  const v = useContext(PECtx)
  if (!v) throw new Error('usePE outside PEStoreProvider')
  return v
}
