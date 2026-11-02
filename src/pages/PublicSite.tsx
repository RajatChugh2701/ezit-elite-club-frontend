// Public marketing website: home, benefits, plans, how it works, corporate, invitation, FAQs, contact.
// Prices and allowances come from the draft plan configuration — never hard-coded here.

import { useState, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowRight, Briefcase, Check, ChevronDown, Clock, FileLock2, Globe2, HandCoins, Home as HomeIcon, LifeBuoy, Mail, MapPin, Minus,
  ScrollText, ShieldCheck, Sparkles, UserRound, Users, Vault,
} from 'lucide-react'
import { PublicShell } from '../components/Layout'
import { Badge, Button, Card, Field, Input, Notice, Segmented, Select, SimLabel, Textarea, useUI } from '../components/ui'
import { useApp } from '../data/store'
import { CITIES, CONFIG_VERSION, CONSULTATION_TYPES, EXCHANGE_RATES, FAQ, FX_NOTE, PLANS, SERVICE_CATEGORIES } from '../data/config'
import type { MemberCategory } from '../data/types'
import { cx, inr } from '../lib/format'

const Hl = ({ children }: { children: ReactNode }) => <span className="text-gold">{children}</span>

function Hero({ eyebrow, title, sub, children }: { eyebrow: string; title: ReactNode; sub: ReactNode; children?: ReactNode }) {
  return (
    <section className="ambient border-b border-line">
      <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 md:py-24">
        <p className="eyebrow mb-4">{eyebrow}</p>
        <h1 className="serif max-w-3xl text-[2.6rem] leading-[1.08] sm:text-6xl">{title}</h1>
        <p className="mt-5 max-w-2xl text-[17px] text-mute">{sub}</p>
        {children}
      </div>
    </section>
  )
}

function Section({ title, sub, children, alt, id }: { title: ReactNode; sub?: ReactNode; children: ReactNode; alt?: boolean; id?: string }) {
  return (
    <section id={id} className={cx('border-b border-line', alt && 'bg-bg2')}>
      <div className="mx-auto max-w-[1320px] px-4 py-16 sm:px-6 md:py-20">
        <h2 className="serif max-w-2xl text-3xl sm:text-[2.6rem] sm:leading-tight">{title}</h2>
        {sub && <div className="mt-3 max-w-2xl text-mute">{sub}</div>}
        <div className="mt-10">{children}</div>
      </div>
    </section>
  )
}

export const BENEFITS = [
  { icon: Users, name: 'The Expert Council', desc: 'Sessions with vetted tax, legal, property and financial-planning experts, online or in person.', eligibility: 'All members and registered beneficiaries.', limit: 'Five included eligible consultations per benefit year; further sessions are charged and shown before you confirm.', excl: 'Specialist sessions (e.g. cross-border tax) are charged separately.' },
  { icon: HandCoins, name: 'Emergency funding readiness', desc: 'Prepare a consented KYC profile in advance and hand an emergency request to a lending partner in one step.', eligibility: 'Members who opt in and consent to partner data sharing.', limit: 'Eligibility, amount, pricing and disbursement are decided solely by the partner.', excl: 'EZIT does not lend or guarantee approval, amount or timing.' },
  { icon: ScrollText, name: 'Rescue & recovery', desc: 'After the loss of a family member, help establishing claimant authority and coordinating asset tracing with partners.', eligibility: 'Eligible death event and verified legal authority of the claimant.', limit: 'Documentation credit covers eligible, approved paperwork and service charges (₹50,000–₹1,00,000 by plan, draft).', excl: 'Recovery proceeds are never guaranteed.' },
  { icon: Vault, name: 'Private vault', desc: 'Store identity, property and insurance documents; share with a named executive or expert for one case, for a limited time.', eligibility: 'Members; delegates only see documents you share with them.', limit: 'Time-boxed sharing, revocable at any time, with an access log.', excl: 'No blanket access for executives.' },
  { icon: Sparkles, name: 'Concierge services', desc: 'A dedicated Personal Executive for errands, visits, paperwork, elder support and property matters across four cities.', eligibility: 'Members and registered beneficiaries; delegates within their permissions.', limit: 'Configured executive hours per benefit year (draft 15–30 h by plan); beyond that, charged at the published rate.', excl: 'Government fees and third-party charges are billed at actuals.' },
  { icon: FileLock2, name: 'Documentation assistance', desc: 'Property tax, mutation, KYC, certificates, insurance claims and legal drafting coordinated end to end.', eligibility: 'Members and authorised representatives.', limit: 'Some paperwork uses executive hours; some is charged per the catalogue.', excl: 'Litigation and court representation.' },
]

const STEPS = [
  ['Explore membership', 'Compare plans and benefits, or speak to us.'], ['Request an invitation', 'Or verify eligibility — NRI, India-based, or through your employer.'],
  ['Complete registration', 'Verified email and mobile, addresses and family details.'], ['Select a plan', 'See prices, taxes and what’s included before you commit.'],
  ['Pay or get sponsor approval', 'Secure payment, or your employer approves your allocation.'], ['Activate membership', 'Your benefit year and entitlement ledger begin.'],
  ['Meet your Personal Executive', 'Assigned in your home city, with backup and supervisor.'], ['Request services', 'In the app, by message, or through the AI concierge.'],
  ['Track everything', 'Live visit status, case timelines, approvals and invoices.'],
]

export function PublicHome() {
  const [cat, setCat] = useState<MemberCategory>('NRI')
  return (
    <PublicShell>
      <section className="ambient relative overflow-hidden border-b border-line">
        <img src="/hero-parents.jpg" alt="" className="absolute inset-y-0 right-0 hidden h-full w-[46%] object-cover object-[55%_30%] opacity-60 [mask-image:linear-gradient(to_right,transparent,black_45%)] lg:block" />
        <div className="relative mx-auto max-w-[1320px] px-4 py-20 sm:px-6 md:py-32">
          <p className="eyebrow mb-5">By invitation · Personal concierge & family care</p>
          <h1 className="serif max-w-2xl text-[3rem] leading-[1.02] sm:text-7xl">Everything else, <em className="text-gold">handled.</em></h1>
          <p className="mt-6 max-w-lg text-[17px] text-mute">A private membership that gives you a dedicated Personal Executive in India, a council of experts, and a secure way to look after your family, property and paperwork — wherever you live.</p>
          <div className="mt-9 flex flex-wrap gap-3">
            <Button size="lg" to="/invite" className="rounded-xl">Get Exclusive Invite</Button>
            <Button size="lg" variant="secondary" to="/membership-plans" className="rounded-xl">Explore membership</Button>
          </div>
          <dl className="mt-14 grid max-w-2xl grid-cols-2 gap-6 sm:grid-cols-4">
            {[['4', 'Phase 1 cities'], ['5', 'Expert sessions / year'], ['1', 'Dedicated executive'], ['3', 'Paths: NRI, India, Corporate']].map(([n, l]) => (
              <div key={l}><dt className="sr-only">{l}</dt><dd className="serif text-4xl text-gold">{n}</dd><dd className="mt-1 text-[13px] text-mute">{l}</dd></div>
            ))}
          </dl>
        </div>
      </section>

      <Section title={<>One trusted team for <Hl>what matters most</Hl></>} sub="Membership highlights">
        <div className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line md:grid-cols-3">
          {BENEFITS.slice(0, 6).map(b => (
            <div key={b.name} className="bg-surface p-7">
              <b.icon className="mb-5 size-6 text-gold" aria-hidden />
              <p className="text-lg text-ivory">{b.name}</p>
              <p className="mt-2 text-sm text-mute">{b.desc}</p>
            </div>
          ))}
        </div>
        <div className="mt-6"><Link to="/benefits" className="link inline-flex items-center gap-1 text-sm">All benefits, limits and exclusions <ArrowRight className="size-4" /></Link></div>
      </Section>

      <Section alt title={<>Always <Hl>within reach</Hl></>} sub="Concierge availability and support">
        <div className="grid gap-5 md:grid-cols-3">
          {[[Clock, 'Personal Executive hours', 'Mon–Sat, typically 9 AM – 6 PM IST in each city. Exact hours confirmed at onboarding.'],
            [LifeBuoy, 'Escalation & support', 'Backup executive and city supervisor for every member; complaints tracked separately with response targets.'],
            [MapPin, 'Coverage', `${CITIES.map(c => c.name).join(', ')}. Request help in any covered city, not only your home city.`]].map(([I, t, d]) => {
            const Icon = I as typeof Clock
            return <Card key={t as string} className="p-7"><Icon className="mb-4 size-6 text-gold" aria-hidden /><p className="text-lg">{t as string}</p><p className="mt-2 text-sm text-mute">{d as string}</p></Card>
          })}
        </div>
      </Section>

      <Section title={<>How membership <Hl>works</Hl></>}>
        <ol className="grid gap-4 sm:grid-cols-3">
          {STEPS.slice(0, 6).map(([t, d], i) => (
            <li key={t} className="rounded-2xl border border-line bg-surface p-6"><span className="serif text-3xl text-gold">{String(i + 1).padStart(2, '0')}</span><p className="mt-3 text-ivory">{t}</p><p className="mt-1 text-sm text-mute">{d}</p></li>
          ))}
        </ol>
        <div className="mt-6"><Link to="/how-it-works" className="link inline-flex items-center gap-1 text-sm">See the full journey <ArrowRight className="size-4" /></Link></div>
      </Section>

      <Section alt title={<>Membership <Hl>plans</Hl></>} sub={<>Draft commercial inputs ({CONFIG_VERSION}) — subject to approval.</>}>
        <div className="mb-6"><Segmented label="Category" value={cat} onChange={setCat} options={[{ value: 'NRI', label: 'NRI' }, { value: 'IND', label: 'India-based' }, { value: 'CORP', label: 'Corporate' }]} /></div>
        <div className="grid gap-5 md:grid-cols-2">{PLANS.filter(p => p.category === cat).map(p => <PlanCard key={p.code} code={p.code} currency="INR" compact />)}</div>
        <div className="mt-6"><Link to="/membership-plans" className="link inline-flex items-center gap-1 text-sm">Compare all plans <ArrowRight className="size-4" /></Link></div>
      </Section>

      <section className="border-b border-line">
        <div className="mx-auto grid max-w-[1320px] gap-10 px-4 py-20 sm:px-6 md:grid-cols-2 md:items-center">
          <div>
            <p className="eyebrow mb-3">By invitation</p>
            <h2 className="serif text-4xl sm:text-5xl">Membership is <Hl>exclusive.</Hl></h2>
            <p className="mt-4 max-w-md text-mute">Request an invitation and a membership advisor will contact you to confirm eligibility. Have a code from your employer? Use it to activate a sponsored membership.</p>
          </div>
          <div className="flex flex-wrap gap-3 md:justify-end"><Button size="lg" to="/invite" className="rounded-xl">Request an invitation</Button><Button size="lg" variant="secondary" to="/corporate" className="rounded-xl">Corporate membership</Button></div>
        </div>
      </section>

      <Section alt title={<>Built on <Hl>trust</Hl></>} sub="Trust indicators — client testimonials will appear once approved for publication.">
        <div className="grid gap-5 md:grid-cols-4">
          {[[ShieldCheck, 'Verified executives', 'Background verification status and date shown on every profile — never the underlying records.'],
            [FileLock2, 'Consent first', 'Separate consent for marketing, WhatsApp, sensitive documents, lender sharing and AI processing.'],
            [Users, 'Family-safe access', 'Adding family never grants account access. Delegates see only what you permit, until you revoke.'],
            [ScrollText, 'Transparent ledger', 'Every hour and credit is tracked with holds, usage and reversals — no surprises.']].map(([I, t, d]) => {
            const Icon = I as typeof Clock
            return <div key={t as string}><Icon className="mb-3 size-5 text-gold" aria-hidden /><p className="text-ivory">{t as string}</p><p className="mt-1 text-sm text-mute">{d as string}</p></div>
          })}
        </div>
      </Section>

      <FaqBlock limit={6} />
    </PublicShell>
  )
}

export function PlanCard({ code, currency, compact }: { code: string; currency: string; compact?: boolean }) {
  const p = PLANS.find(x => x.code === code)!
  const fx = EXCHANGE_RATES.find(r => r.code === currency)!
  const price = p.priceINR === null ? 'Per corporate contract' : currency === 'INR' ? inr(p.priceINR) : `${fx.symbol}${Math.round(p.priceINR * fx.perINR).toLocaleString('en-US')}`
  return (
    <Card className="flex flex-col p-7">
      <div className="flex items-start justify-between gap-3">
        <div><p className="serif text-2xl">{p.name}</p><p className="mt-1 text-sm text-mute">{p.audience}</p></div>
        <Badge tone="gold" dot={false}>{p.termYears ? `${p.termYears} years` : 'Contract term'}</Badge>
      </div>
      <p className="serif mt-6 text-4xl text-gold">{price}</p>
      <p className="text-[12.5px] text-dim">{p.priceINR ? 'One-time prepaid, plus GST · draft price' : 'Funded by your employer'}</p>
      <ul className="mt-6 space-y-2.5 border-t border-line pt-5 text-sm">
        <li className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />{p.execHoursPerYear} Personal Executive hours each benefit year</li>
        <li className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />{p.consultationsPerYear} expert consultations each benefit year</li>
        <li className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />Documentation credit up to {inr(p.docCreditINR)} for eligible events</li>
        {!compact && p.highlights.map(h => <li key={h} className="flex gap-2.5"><Check className="mt-0.5 size-4 shrink-0 text-gold" aria-hidden />{h}</li>)}
      </ul>
      {!compact && <ul className="mt-4 space-y-1.5 text-[13px] text-dim">{p.exclusions.map(x => <li key={x} className="flex gap-2.5"><Minus className="mt-0.5 size-3.5 shrink-0" aria-hidden />Not included: {x}</li>)}</ul>}
      <div className="mt-auto pt-6"><Button className="w-full rounded-xl" variant={p.category === 'CORP' ? 'secondary' : 'primary'} to={p.category === 'CORP' ? '/corporate' : `/apply?category=${p.category}&plan=${p.code}`}>{p.category === 'CORP' ? 'Activate through your employer' : `Select ${p.name}`}</Button></div>
    </Card>
  )
}

export function BenefitsPage() {
  return (
    <PublicShell>
      <Hero eyebrow="Membership benefits" title={<>Everything a family needs, <Hl>in one membership.</Hl></>} sub="Each benefit below shows who it is for, the applicable limit and what is excluded. Allowances are draft plan configuration values." />
      <Section title="Benefits in detail">
        <div className="space-y-4">
          {BENEFITS.map(b => (
            <Card key={b.name} className="grid gap-6 p-7 md:grid-cols-[260px_1fr_1fr_1fr]">
              <div><b.icon className="mb-3 size-6 text-gold" aria-hidden /><p className="serif text-2xl">{b.name}</p></div>
              <div><p className="mb-1 text-[12px] uppercase tracking-wider text-dim">What it is</p><p className="text-sm text-mute">{b.desc}</p></div>
              <div><p className="mb-1 text-[12px] uppercase tracking-wider text-dim">Eligibility & limits</p><p className="text-sm text-mute">{b.eligibility} {b.limit}</p></div>
              <div><p className="mb-1 text-[12px] uppercase tracking-wider text-dim">Exclusions</p><p className="text-sm text-mute">{b.excl}</p></div>
            </Card>
          ))}
        </div>
        <Card className="mt-8 p-7">
          <p className="mb-3 text-[12px] uppercase tracking-wider text-dim">Expert Council — consultation areas</p>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{CONSULTATION_TYPES.map(c => <li key={c.id}><p className="text-ivory">{c.name}</p><p className="text-[13px] text-dim">{c.creditEligible ? 'Included credit eligible' : `${inr(c.feeINR)} + GST`}</p></li>)}</ul>
        </Card>
      </Section>
    </PublicShell>
  )
}

export function PlansPage() {
  const [cur, setCur] = useState('INR')
  const groups: { title: string; codes: string[] }[] = [
    { title: 'Elite 10', codes: ['ELITE10-NRI', 'ELITE10-IND'] }, { title: 'Elite 25', codes: ['ELITE25-NRI', 'ELITE25-IND'] }, { title: 'Elite 1 (Corporate)', codes: ['ELITE1-CORP'] },
  ]
  return (
    <PublicShell>
      <Hero eyebrow="Membership plans" title={<>Choose your <Hl>horizon.</Hl></>} sub="Elite 10 and Elite 25 are prepaid memberships for NRI and India-based members. Elite 1 is sponsored by your employer.">
        <div className="mt-8 flex items-center gap-3 text-sm text-mute">Currency
          <Select aria-label="Currency" value={cur} onChange={e => setCur(e.target.value)} className="h-10 w-28">{EXCHANGE_RATES.map(r => <option key={r.code}>{r.code}</option>)}</Select>
          {cur !== 'INR' && <span className="text-[12px] text-dim">{FX_NOTE}</span>}
        </div>
      </Hero>
      <Section title="Compare plans" sub={<Notice tone="warn" title="Draft commercial inputs">Prices, hour allotments and documentation credits are pending approval and may change.</Notice>}>
        <div className="overflow-x-auto rounded-2xl border border-line">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-bg2 text-left"><tr><th className="px-5 py-4 font-medium text-mute">Plan</th>{PLANS.map(p => <th key={p.code} className="px-4 py-4 font-medium text-ivory">{p.name}</th>)}</tr></thead>
            <tbody className="divide-y divide-line">
              {[
                ['Audience', (p: typeof PLANS[number]) => p.audience],
                ['Term', (p: typeof PLANS[number]) => (p.termYears ? `${p.termYears} years` : 'Contract-defined')],
                ['Price', (p: typeof PLANS[number]) => (p.priceINR === null ? 'Corporate contract' : cur === 'INR' ? inr(p.priceINR) : `${EXCHANGE_RATES.find(r => r.code === cur)!.symbol}${Math.round(p.priceINR * EXCHANGE_RATES.find(r => r.code === cur)!.perINR).toLocaleString('en-US')}`)],
                ['Executive hours / year', (p: typeof PLANS[number]) => `${p.execHoursPerYear} h`],
                ['Consultations / year', (p: typeof PLANS[number]) => String(p.consultationsPerYear)],
                ['Documentation credit', (p: typeof PLANS[number]) => inr(p.docCreditINR)],
                ['Eligibility', (p: typeof PLANS[number]) => (p.category === 'NRI' ? 'NRI / OCI self-attestation' : p.category === 'IND' ? 'Self-declared income > ₹50 lakh p.a.' : 'Employer invitation + sponsor approval')],
              ].map(([l, f]) => (
                <tr key={l as string}><th scope="row" className="px-5 py-3.5 text-left font-normal text-dim">{l as string}</th>{PLANS.map(p => <td key={p.code} className={cx('px-4 py-3.5', l === 'Price' ? 'text-gold' : 'text-ivory')}>{(f as (p: typeof PLANS[number]) => string)(p)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
        {groups.map(g => (
          <div key={g.title} className="mt-12">
            <h3 className="serif mb-5 text-2xl">{g.title}</h3>
            <div className="grid gap-5 md:grid-cols-2">{g.codes.map(c => <PlanCard key={c} code={c} currency={cur} />)}</div>
          </div>
        ))}
      </Section>
    </PublicShell>
  )
}

export function HowItWorksPage() {
  return (
    <PublicShell>
      <Hero eyebrow="How it works" title={<>From invitation to <Hl>peace of mind.</Hl></>} sub="Nine simple steps — most members are set up in a single sitting." />
      <Section title="The membership journey">
        <ol className="relative mx-auto max-w-3xl space-y-8 pl-10 before:absolute before:bottom-3 before:left-[15px] before:top-3 before:w-px before:bg-line">
          {STEPS.map(([t, d], i) => (
            <li key={t} className="relative">
              <span className="absolute -left-10 grid size-8 place-items-center rounded-full border border-gold bg-surface text-sm text-gold">{i + 1}</span>
              <p className="text-lg text-ivory">{t}</p><p className="text-mute">{d}</p>
            </li>
          ))}
        </ol>
        <div className="mt-12 flex flex-wrap justify-center gap-3"><Button to="/invite" className="rounded-xl">Request an invitation</Button><Button to="/apply" variant="secondary" className="rounded-xl">I have an invitation — apply</Button></div>
      </Section>
    </PublicShell>
  )
}

function EnquiryForm({ kind, onDone }: { kind: 'invite' | 'corporate' | 'contact'; onDone?: (id: string) => void }) {
  const { actions } = useApp()
  const [params] = useSearchParams()
  const [f, setF] = useState({ name: '', email: '', phone: '', city: '', interest: params.get('plan') ?? '', company: '', code: '', message: '' })
  const [err, setErr] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<string>()
  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErr(undefined); setBusy(true)
    await new Promise(r => setTimeout(r, 700))
    const r = actions.submitEnquiry(kind, { name: f.name, email: f.email, phone: f.phone, city: f.city || undefined, interest: f.interest || undefined, company: f.company || undefined, code: f.code || undefined, message: f.message || undefined })
    setBusy(false)
    if (!r.ok) return setErr(r.error)
    setDone(r.data); onDone?.(r.data)
  }
  if (done) return (
    <Card className="p-8 text-center">
      <ShieldCheck className="mx-auto mb-4 size-9 text-gold" aria-hidden />
      <p className="serif text-3xl">Thank you{f.name ? `, ${f.name.split(' ')[0]}` : ''}.</p>
      <p className="mx-auto mt-2 max-w-md text-mute">Reference <span className="text-ivory">{done}</span>. {kind === 'invite' ? 'A membership advisor will contact you within two working days to confirm eligibility.' : kind === 'corporate' ? 'Our corporate team will be in touch to discuss sponsorship.' : 'We’ll respond within one working day.'}</p>
      <p className="mt-4"><SimLabel>Simulated — no message is sent</SimLabel></p>
    </Card>
  )
  return (
    <Card className="p-6 sm:p-8">
      <form onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" required htmlFor="ef-n"><Input id="ef-n" autoComplete="name" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></Field>
        <Field label="Email address" required htmlFor="ef-e"><Input id="ef-e" type="email" autoComplete="email" value={f.email} onChange={e => setF({ ...f, email: e.target.value })} /></Field>
        <Field label="Mobile number (with country code)" required htmlFor="ef-p"><Input id="ef-p" type="tel" autoComplete="tel" value={f.phone} onChange={e => setF({ ...f, phone: e.target.value })} /></Field>
        {kind !== 'contact' && <Field label="City in India you need help in" htmlFor="ef-c"><Select id="ef-c" value={f.city} onChange={e => setF({ ...f, city: e.target.value })}><option value="">Select</option>{CITIES.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>}
        {kind === 'invite' && <>
          <Field label="Membership interest" htmlFor="ef-i"><Select id="ef-i" value={f.interest} onChange={e => setF({ ...f, interest: e.target.value })}><option value="">Not sure yet</option>{PLANS.filter(p => p.category !== 'CORP').map(p => <option key={p.code} value={p.name}>{p.name}</option>)}</Select></Field>
          <Field label="Invitation code (if you have one)" htmlFor="ef-code" hint="Have an employer code? Use Corporate membership."><Input id="ef-code" value={f.code} onChange={e => setF({ ...f, code: e.target.value.toUpperCase() })} /></Field>
        </>}
        {kind === 'corporate' && <Field label="Company" required htmlFor="ef-co"><Input id="ef-co" autoComplete="organization" value={f.company} onChange={e => setF({ ...f, company: e.target.value })} /></Field>}
        {kind !== 'invite' && <Field className="sm:col-span-2" label={kind === 'corporate' ? 'Number of employees and cities' : 'How can we help?'} htmlFor="ef-m"><Textarea id="ef-m" value={f.message} onChange={e => setF({ ...f, message: e.target.value })} /></Field>}
        {err && <Notice tone="bad" className="sm:col-span-2">{err}</Notice>}
        <div className="flex flex-wrap items-center gap-4 sm:col-span-2">
          <Button type="submit" loading={busy} className="rounded-xl">{kind === 'invite' ? 'Submit request' : 'Send enquiry'}</Button>
          <p className="text-[12.5px] text-dim">We use these details only to respond. See our <Link className="link" to="/legal/privacy">privacy notice</Link>.</p>
        </div>
      </form>
    </Card>
  )
}

export function InvitePage() {
  return (
    <PublicShell>
      <Hero eyebrow="Exclusive invitation" title={<>Request your <Hl>invitation.</Hl></>} sub="Membership is by invitation. Tell us a little about yourself and a membership advisor will be in touch." />
      <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6"><EnquiryForm kind="invite" /></div>
    </PublicShell>
  )
}

export function CorporatePage() {
  const nav = useNavigate()
  return (
    <PublicShell>
      <Hero eyebrow="Corporate membership" title={<>Care for your leaders, <Hl>and their families.</Hl></>} sub="Elite 1 CORP IND is sponsored by your organisation for eligible executives — with privacy built in.">
        <div className="mt-8 flex flex-wrap gap-3"><Button className="rounded-xl" onClick={() => nav('/apply?category=CORP')}>I have an employee invitation</Button><Button variant="secondary" className="rounded-xl" onClick={() => document.getElementById('enquiry')?.scrollIntoView({ behavior: 'smooth' })}>Enquire as an employer</Button></div>
      </Hero>
      <Section title="How sponsorship works">
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {[[Briefcase, 'Employee eligibility', 'Your organisation decides who is eligible and maintains the roster.'],
            [Mail, 'Invitation-based registration', 'Employees register with an invitation code and their employee ID.'],
            [ShieldCheck, 'Sponsor approval', 'Allocation is approved by the sponsor; member activation is audited separately.'],
            [Users, 'Company allocation', 'Seats and annual entitlements per contract. Sponsors see aggregate usage only — never personal records.']].map(([I, t, d]) => {
            const Icon = I as typeof Clock
            return <Card key={t as string} className="p-6"><Icon className="mb-4 size-6 text-gold" aria-hidden /><p className="text-ivory">{t as string}</p><p className="mt-1 text-sm text-mute">{d as string}</p></Card>
          })}
        </div>
        <Card className="mt-6 p-6"><p className="text-ivory">Corporate visitor concierge</p><p className="mt-1 text-sm text-mute">Dedicated or fractional executive support for visiting leaders — itinerary, meetings logistics and on-ground coordination, at sponsor-approved rates, tracked separately from member bundles.</p></Card>
      </Section>
      <section id="enquiry" className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <h2 className="serif mb-6 text-3xl">Employer enquiry</h2>
        <EnquiryForm kind="corporate" />
      </section>
    </PublicShell>
  )
}

function FaqBlock({ limit }: { limit?: number }) {
  const groups: { title: string; items: { q: string; a: string }[] }[] = [
    { title: 'Membership', items: FAQ.slice(0, 2) },
    { title: 'Benefits', items: [FAQ[2], { q: 'Is documentation credit cash?', a: 'No. It is applied only to eligible, approved paperwork and service charges after a verified event. It cannot be withdrawn.' }] },
    { title: 'Payments', items: [{ q: 'Which payment methods are supported?', a: 'UPI, cards and netbanking; international cards subject to merchant approval. Corporate memberships are invoiced to the sponsor.' }, { q: 'How does postpaid billing work?', a: 'Out-of-bundle services can be added to a monthly statement within your credit limit, with approval for anything beyond the quote.' }] },
    { title: 'Concierge assistance', items: [FAQ[0], FAQ[5]] },
    { title: 'Family access', items: [FAQ[3], { q: 'Does adding a family member give them access?', a: 'No. Family members are beneficiaries. Account access is only for delegates you explicitly invite, with the permissions you choose.' }] },
    { title: 'Account management', items: [{ q: 'How do I sign in?', a: 'With a one-time code to your email or mobile, or a passkey. Sensitive actions ask for a fresh verification.' }, FAQ[4]] },
  ]
  const flat = groups.flatMap(g => g.items.map(i => ({ ...i, g: g.title })))
  const items = limit ? flat.slice(0, limit) : flat
  return (
    <Section id="faq" title={<>Frequently asked <Hl>questions</Hl></>}>
      <div className="mx-auto max-w-3xl divide-y divide-line border-y border-line">
        {items.map((f, i) => (
          <details key={i} className="group py-4">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[16px] text-ivory">
              <span><span className="mr-3 text-[11px] uppercase tracking-wider text-dim">{f.g}</span>{f.q}</span>
              <ChevronDown className="size-4 shrink-0 text-gold transition-transform group-open:rotate-180" aria-hidden />
            </summary>
            <p className="mt-3 text-mute">{f.a}</p>
          </details>
        ))}
      </div>
      {limit && <div className="mt-6 text-center"><Link to="/faqs" className="link text-sm">All FAQs</Link></div>}
    </Section>
  )
}

export function FaqPage() {
  return <PublicShell><Hero eyebrow="FAQs" title={<>Answers, <Hl>clearly.</Hl></>} sub="Membership, benefits, payments, concierge assistance, family access and your account." /><FaqBlock /></PublicShell>
}

export function ContactPage() {
  return (
    <PublicShell>
      <Hero eyebrow="Contact & support" title={<>We’re <Hl>here.</Hl></>} sub="Prospective members, existing members and employers — reach the right team." />
      <div className="mx-auto grid max-w-[1320px] gap-8 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-4">
          {[[UserRound, 'Members', 'Sign in and message your Personal Executive, or raise a support case from the app.', '/login', 'Member sign in'],
            [Globe2, 'Prospective members', 'Request an invitation and a membership advisor will contact you.', '/invite', 'Request invitation'],
            [Briefcase, 'Employers', 'Sponsor memberships for your leaders.', '/corporate', 'Corporate membership'],
            [HomeIcon, 'Office', 'Hyderabad (head office) · Mumbai · Bengaluru · Delhi-NCR. Contact numbers and addresses to be confirmed.', '', '']].map(([I, t, d, to, cta]) => {
            const Icon = I as typeof Clock
            return <Card key={t as string} className="p-6"><Icon className="mb-3 size-5 text-gold" aria-hidden /><p className="text-ivory">{t as string}</p><p className="mt-1 text-sm text-mute">{d as string}</p>{to && <Link to={to as string} className="link mt-3 inline-block text-sm">{cta as string}</Link>}</Card>
          })}
        </div>
        <div><h2 className="serif mb-5 text-3xl">Send an enquiry</h2><EnquiryForm kind="contact" /></div>
      </div>
    </PublicShell>
  )
}
