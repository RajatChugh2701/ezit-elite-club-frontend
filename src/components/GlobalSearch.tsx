import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, Search } from 'lucide-react'
import { useApp } from '../data/store'
import { actor, visibleDocuments, visibleRequests } from '../data/selectors'
import { SERVICES, categoryName } from '../data/config'
import { Modal } from './ui'
import { cx } from '../lib/format'

const PAGES = [
  ['Overview', '/home'], ['My Membership', '/membership'], ['Benefit usage & ledger', '/membership?tab=ledger'], ['Services', '/services'],
  ['Request assistance', '/request/new'], ['My Requests', '/requests'], ['Pending approvals', '/requests?status=awaiting_approval'],
  ['Appointments', '/appointments'], ['Expert consultations', '/consultations'], ['My Family & Delegates', '/family'], ['Concierge Team', '/team'],
  ['Messages', '/messages'], ['Secure Vault', '/documents'], ['Payments & invoices', '/payments'], ['Financial Assistance', '/financial'],
  ['AI Concierge', '/assistant'], ['Support', '/support'], ['Notifications', '/notifications'], ['Profile & Security', '/profile'], ['Cancellation & refund estimate', '/membership/cancel'],
] as const

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { state } = useApp()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [i, setI] = useState(0)
  useEffect(() => { if (open) { setQ(''); setI(0) } }, [open])
  const isMember = actor(state).kind === 'member'

  const results = useMemo(() => {
    const t = q.trim().toLowerCase()
    const hit = (s: string) => !t || s.toLowerCase().includes(t)
    const out: { group: string; label: string; sub?: string; to: string }[] = []
    PAGES.filter(([l]) => hit(l)).slice(0, t ? 6 : 5).forEach(([l, to]) => out.push({ group: 'Go to', label: l, to }))
    if (t) {
      SERVICES.filter(s => !state.ops.catalogueDisabled.includes(s.id) && hit(`${s.name} ${s.summary}`)).slice(0, 4).forEach(s => out.push({ group: 'Services', label: s.name, sub: categoryName(s.categoryId), to: `/services/${s.id}` }))
      visibleRequests(state).filter(r => hit(`${r.id} ${r.title}`)).slice(0, 4).forEach(r => out.push({ group: 'Requests', label: r.title, sub: r.id, to: `/requests/${r.id}` }))
      visibleDocuments(state).filter(d => hit(d.name)).slice(0, 3).forEach(d => out.push({ group: 'Documents', label: d.name, to: `/documents?doc=${d.id}` }))
      if (isMember) state.invoices.filter(v => hit(`${v.number} ${v.title}`)).slice(0, 3).forEach(v => out.push({ group: 'Invoices', label: v.title, sub: v.number, to: `/payments/invoices/${v.id}` }))
    }
    return out
  }, [q, state, isMember])

  const go = (to: string) => { onClose(); nav(to) }

  return (
    <Modal open={open} onClose={onClose} title="Search" size="lg">
      <label className="relative block">
        <span className="sr-only">Search services, requests, documents or pages</span>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-dim" aria-hidden />
        <input data-autofocus value={q} onChange={e => { setQ(e.target.value); setI(0) }} placeholder="Search services, requests, documents, invoices…"
          onKeyDown={e => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setI(x => Math.min(results.length - 1, x + 1)) }
            if (e.key === 'ArrowUp') { e.preventDefault(); setI(x => Math.max(0, x - 1)) }
            if (e.key === 'Enter' && results[i]) go(results[i].to)
          }}
          role="combobox" aria-expanded aria-controls="search-results" aria-activedescendant={results[i] ? `sr-${i}` : undefined}
          className="h-12 w-full rounded-xl border border-line2 bg-bg2 pl-10 pr-4 text-[15px] placeholder:text-dim focus:border-gold focus:outline-none" />
      </label>
      <ul id="search-results" role="listbox" className="mt-4 max-h-[50vh] overflow-y-auto">
        {results.length === 0 && <li className="px-2 py-6 text-center text-sm text-dim">No matches. Try a service name, request ID or document.</li>}
        {results.map((r, n) => (
          <li key={r.group + r.to + n} role="option" id={`sr-${n}`} aria-selected={i === n}>
            {(n === 0 || results[n - 1].group !== r.group) && <p className="px-2 pb-1 pt-3 text-[11px] uppercase tracking-wider text-dim">{r.group}</p>}
            <button onClick={() => go(r.to)} onMouseEnter={() => setI(n)} className={cx('flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left', i === n ? 'bg-raised' : 'hover:bg-raised')}>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm text-ivory">{r.label}</span>{r.sub && <span className="block text-[12px] text-dim">{r.sub}</span>}</span>
              <ArrowRight className="size-4 text-dim" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[12px] text-dim">Tip: press <kbd className="rounded border border-line px-1">Ctrl</kbd> + <kbd className="rounded border border-line px-1">K</kbd> anywhere.</p>
    </Modal>
  )
}
