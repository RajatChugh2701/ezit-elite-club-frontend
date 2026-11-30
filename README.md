# EZIT ELITE — Member Portal (reference prototype)

A clickable, stateful reference implementation of the member-facing experience described in the
*EZIT ELITE Membership & Concierge Portal PRD v1.0*. All data is fictional and every external
integration (payments, OTP, maps, messaging, partners, AI) is **simulated**.

## Run

```bash
npm install
npm run dev        # http://localhost:5180
npm run build      # type-check + production build
```

Sign in with **Demo member — Ravi Teja** on `/login` (or email `ravi.teja@example.com`, then the
development OTP `246810`). **Demo delegate — Arjun Rao** previews limited delegate access.
Use the account menu → *View portal as* to switch roles, and *Reset demo data* to start over.

## Portals (v2)

| Portal | Entry | Notes |
|---|---|---|
| Public website | `/`, `/benefits`, `/membership-plans`, `/how-it-works`, `/corporate`, `/invite`, `/faqs`, `/contact` | Invite, corporate and contact forms save enquiries that appear in Admin → Members → Invitations & enquiries |
| Member app | `/home` (demo member on `/login`) | Dashboard follows the supplied reference; global search (Ctrl/⌘ K) |
| Personal Executive portal (S14) | `/pe/login` (PE ID `PE1001`, password `Demo@123`, or *Demo login*) | Dashboard, schedule, bookings, members, payments, notifications, profile, help. Own caseload and store — see *Personal Executive portal* below |
| Operations & admin (S24–S27) | `/login` → choose a staff role → *Admin* → `/admin` | Collapsible sidebar; modules filtered by role. Switch roles in the header (demo). Dispatch, corporate visitors, members, corporate rosters, plans/benefits/policy (maker–checker), services, executives, partners, payments, reports, audit, settings |

Brand palette: dark theme uses #07080B / #0A0C10 / #0E1117 surfaces, #4CC6EA accent, #F2F4F7 / #9298A3 text, #202630 borders.
Light theme follows the supplied light dashboard reference (deep teal accent). Admin and ops data is fictional (`src/data/opsSeed.ts`);
staff actions are role-checked in `src/data/opsActions.ts` and written to the audit log.

## Personal Executive portal

Full PE workflow for Anita Sharma (Hyderabad): 8 members, 13 bookings across every status, family
members, delegates, payments and notifications. Dates are generated relative to today.

- **Code:** `src/pages/pe/` — `peData.ts` (types, status rules, seed), `peStore.tsx` (the only place PE
  data changes; `localStorage` key `ezit-pe-portal-v1`), `PEApp.tsx` (shell, login, shared pieces),
  `PEDashboard.tsx`, `PEBookings.tsx`, `PEOther.tsx`.
- **Workflow (enforced in the store, buttons disabled otherwise):** Pending Admin Approval → Approved &
  Assigned → On the Way → Reached → OTP Verified → Service In Progress → Awaiting Member Confirmation →
  Completed. Phone consultations skip travel and OTP: Assigned → In Progress → Awaiting confirmation → Completed.
- **Demo OTP:** `123456`. Valid 10 minutes, 5 attempts, *Resend OTP* issues a new one; *Simulate OTP
  expiry* demonstrates the expired error.
- **Simulated other actors** (dashed *Prototype* label): Admin approve/reject on pending bookings;
  member confirm or raise an issue on bookings awaiting confirmation.
- *Reset demo data* is in the account menu.

Prototype assumptions (not stated in the PRD — confirm before building for real):

1. Member confirmation stands in for the PRD's "end OTP" (S14). Member rejection puts the booking
   **On Hold — Issue Raised**; the PE resumes it and resubmits.
2. Phone consultations have no doorstep OTP; the PE ticks "I confirmed the caller's identity" before starting.
3. A visit's journey can start only on the booking date.
4. PEs see payment status only (the PRD gives invoicing and collection to Finance). PE expenses are captured
   with the completion notes.
5. PEs can't cancel or reschedule; they raise a *Reschedule* or *Cancellation request* issue for the supervisor/Admin.
6. Only email, mobile, languages and photo are self-editable on the PE profile; the rest is supervisor-managed.
7. The PE portal has its own demo data and is **not linked** to the member demo store: actions here don't
   change the member portal's requests, visit tracking or hour ledger.

### PE mobile app (Android)

The same PE screens, data and workflow packaged as a native Android app with Capacitor. Only the shell
differs: app bar with back button and screen title, bottom tab bar, a More sheet (theme, reset demo
data, log out), safe-area insets, bottom-sheet dialogs, fonts bundled offline, a branded icon and splash,
and Android back-button handling (it closes an open dialog first, then goes back, then exits).

| | |
|---|---|
| Try it in a browser | `npm run dev:app` → http://localhost:5181 (use a phone-sized window) |
| Build the web bundle | `npm run build:app` → `dist-pe/` |
| Build the APK | `npm run build:app && npx cap sync android`, then `cd android && ./gradlew assembleDebug` → `android/app/build/outputs/apk/debug/app-debug.apk` |
| Open in Android Studio | `npm run android` |

- Entry `mobile/index.html` → `src/pe-main.tsx`; routes shared with the web portal in `src/pages/pe/peRoutes.tsx`;
  the shell is `PEAppShell` in `src/pages/pe/PEApp.tsx` (chosen when Vite runs with `--mode pe`).
- App ID `com.ezitelite.pe`, name *EZIT ELITE PE* (`capacitor.config.ts`). Icon/splash sources: `node scripts/make-app-assets.mjs`
  then `npx @capacitor/assets generate --android`.
- Toolchain: Gradle wrapper pinned to **9.5.1** so it runs on Android Studio's bundled JDK 25 (`JAVA_HOME` = `…/Android Studio/jbr`);
  Capacitor's default 8.14.3 needs JDK 21. AGP 8.x does not work on Gradle 9.6+.
- The app stores its data on the device (separate from the browser demo). iOS needs a Mac (`npx cap add ios`).

## Themes

Dark and light themes share one token set (`src/index.css`; light overrides under
`:root[data-theme='light']`). Toggle in the header (sun/moon) or Profile → Communication →
Appearance (Match device / Light / Dark). Switching uses a circular View Transition reveal from the
click point, a colour cross-fade where View Transitions aren't supported, and no animation under
`prefers-reduced-motion`. Preference is stored per device (`ezit-theme`) and applied before first
paint to avoid a flash. Logic: `src/lib/theme.ts`.

## Stack

React 18 + TypeScript + Vite 6, Tailwind CSS 4, React Router 6, Lucide icons. Fonts: Inter and
Playfair Display (both SIL OFL, Google Fonts). No backend — state lives in `localStorage`
(`ezit-elite-portal`, versioned schema).

## Where things live

| Path | Purpose |
|---|---|
| `src/data/config.ts` | **All configurable/draft policy**: plans, prices, hour allotments, doc credit, catalogue, experts, executives, booking/cancellation rules, FX, coupons, refund policy |
| `src/data/seed.ts` | Demo account and records (dates generated relative to first load) |
| `src/data/types.ts` | Domain model |
| `src/data/selectors.ts` | Derived balances (from the append-only ledger), invoice totals, slot availability, permission checks |
| `src/data/store.tsx` | The only module that mutates data — swap for an API client later |
| `src/data/integrations.ts` | Simulated payment gateway, OTP, maps, messaging adapters |
| `src/data/ai.ts` | Rule-based AI concierge using live member data |
| `src/pages/*` | Screens |

## PRD → screen map (member-facing)

| PRD | Route(s) |
|---|---|
| S01 Landing & plan explorer | `/` |
| S02 Sign-up & verification, S03 Eligibility & corporate invite | `/apply` (corporate demo code `ACME-7F3K`) |
| S05 Checkout | `/checkout?app=…` (coupons `FOUNDER5`, `WELCOME10K`) |
| S06 Login, MFA, security | `/login`, `/profile?tab=security`, step-up dialog on sensitive actions |
| S07 Dashboard | `/home` |
| S08 Concierge team | `/team`, `/messages` |
| S09 Catalogue | `/services`, `/services/:id` |
| S10 Request wizard | `/request/new` |
| S11 Availability & booking | wizard step 4, `/appointments`, `/appointments/:id` (reschedule/cancel) |
| S12 Requests & timeline, approvals | `/requests`, `/requests/:id` |
| S13 Live visit | `/requests/:id/visit` |
| S04 Family & delegation | `/family` |
| S15 Consultations | `/consultations` |
| S16 Emergency funding, S17 Financial assurance | `/financial`, `/financial/:id` |
| S18 Vault | `/documents` |
| S19 AI concierge | `/assistant` |
| S20 Wallet & utilisation, S21 Invoices & payments | `/payments`, `/payments/invoices/:id` |
| S22 Support & complaints | `/support`, `/support/:id` |
| S23 Cancellation estimator | `/membership/cancel` |
| Notifications | bell menu, `/notifications` |

Internal screens (S14 PE app, S24–S27 ops/admin/reporting) are intentionally out of scope.

## Unresolved policies (configurable, not final)

Executive-hour allotment, documentation credit, anniversary/reset, plan prices, late-cancel and
reschedule rules, postpaid credit limit/approval threshold, consultation fees after credits, and the
cancellation/refund example values are all in `config.ts` and labelled *draft* or *illustrative* in
the UI. Set `CANCELLATION_POLICY.configured = false` to show the estimate as unavailable.

Note: the suggested validity date (8 Nov 2036) conflicts with a 10-year plan that is already active
today, so the demo membership starts ~8.5 months before first load and validity is derived from it.

## Journeys verified in the browser

A (apply → checkout → confirmation), C (wizard → scheduled request, hours held), D (consultation
with included credit; cancel releases hold), E (approval → status, count, notification), F (accept
invitation, revoke with step-up), G (upload, share, revoke, access log), H (payment failure → retry
→ success, unpaid balance updated), I (visit on the way → arrived → start/end OTP → completed,
hours settled), J (estimate → request under review, membership stays active), K (complaint → ID →
timeline → message), L (state survives reload), M (delegate denied unauthorised request, document
and payments), N (all routes render at 375 px with no horizontal overflow). No automated test
suite is included.

Not production-grade: no real authentication, authorisation, encryption, malware scanning,
payment processing or compliance.
